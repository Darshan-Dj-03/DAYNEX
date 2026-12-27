#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use tauri::{Manager, Emitter};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_autostart::ManagerExt as AutostartExt;
use serde::Deserialize;
use std::{collections::HashSet, fs, time::Duration};
#[derive(Deserialize)]
struct Event { id: String, title: String }
fn main() {
 tauri::Builder::default()
  .plugin(tauri_plugin_notification::init())
  .plugin(tauri_plugin_autostart::Builder::new().build())
  .setup(|app| {
   let handle=app.handle().clone();
   let menu=tauri::menu::MenuBuilder::new(app).text("show","Show DAYNEX").text("enable","Enable startup").text("disable","Disable startup").text("quit","Quit").build()?;
   let mut tray=tauri::tray::TrayIconBuilder::new().menu(&menu).tooltip("DAYNEX Companion");
   if let Some(icon)=app.default_window_icon(){tray=tray.icon(icon.clone());}
   tray.on_menu_event(|app,event| match event.id().as_ref(){
    "show"=>{if let Some(w)=app.get_webview_window("main"){let _=w.show();let _=w.set_focus();}},
    "enable"=>{let _=app.autolaunch().enable();},
    "disable"=>{let _=app.autolaunch().disable();},
    "quit"=>app.exit(0), _=>()
   }).build(app)?;
   tauri::async_runtime::spawn(async move {
    let file=handle.path().app_data_dir().ok().map(|p|p.join("delivered.json"));
    let mut seen:HashSet<String>=file.as_ref().and_then(|p|fs::read(p).ok()).and_then(|b|serde_json::from_slice(&b).ok()).unwrap_or_default();
    let client=reqwest::Client::builder().timeout(Duration::from_secs(8)).build().unwrap_or_default();
    loop {
     if let Ok(response)=client.get("http://127.0.0.1:3001/api/desktop/pending").send().await {
      if let Ok(events)=response.json::<Vec<Event>>().await {
       for event in events {
        if !seen.contains(&event.id) {
         if handle.notification().builder().title("DAYNEX").body(&event.title).show().is_ok() {
          seen.insert(event.id.clone());
          if let Some(p)=&file {if let Some(parent)=p.parent(){let _=fs::create_dir_all(parent);} if let Ok(bytes)=serde_json::to_vec(&seen){let _=fs::write(p,bytes);}}
         } else {continue;}
        }
        let _=client.post(format!("http://127.0.0.1:3001/api/desktop/{}/ack",event.id)).send().await;
       }
      }
     }
     tokio::time::sleep(Duration::from_secs(20)).await;
    }
   });
   Ok(())
  })
  .on_window_event(|window,event|{if let tauri::WindowEvent::CloseRequested{api,..}=event {api.prevent_close();let _=window.hide();}})
  .run(tauri::generate_context!()).expect("DAYNEX companion failed");
}

