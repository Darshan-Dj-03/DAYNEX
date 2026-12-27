export function telegramConfigured(){
 return Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()&&process.env.TELEGRAM_CHAT_ID?.trim());
}
export async function sendTelegram(text:string){
 const token=process.env.TELEGRAM_BOT_TOKEN?.trim(),chat=process.env.TELEGRAM_CHAT_ID?.trim();
 if(!token||!chat)throw new Error('Telegram is not configured in the running server. Restart DAYNEX after editing apps/server/.env.');
 let response:Response;
 try{
  response=await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({chat_id:chat,text}),signal:AbortSignal.timeout(10000)
  });
 }catch{throw new Error('Could not reach Telegram. Check the server internet connection.');}
 if(!response.ok)throw new Error(response.status===401||response.status===404
  ?'Telegram rejected the bot token. Check the token in apps/server/.env and restart.'
  :response.status===400||response.status===403
   ?'Telegram could not deliver to this chat. Check the chat ID and send /start to the bot.'
   :'Telegram returned HTTP '+response.status+'. Try again later.');
}
