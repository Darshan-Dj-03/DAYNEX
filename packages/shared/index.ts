export type Node = {id:string;parentId:string|null;title:string;description:string;start:string;end:string;category:string;color:string;priority:string;completed:boolean;recurring:boolean;x:number;y:number};
export type Day = {id:string;date:string;nodes:Node[]};
export type Task = {id:string;activityId:string|null;title:string;description:string;dueAt:string|null;remindAt:string|null;priority:string;category:string;tags:string[];recurrence:string;completed:boolean};
export type Session = {id:string;minutes:number;notes:string;activityId:string|null;completedAt:string};
export type Template = {id:string;name:string;nodes:Node[]};
export type Reward = {id:string;title:string;cost:number;redeemedAt:string|null};
export type Workspace = {id:string;name:string;timezone:string;settings:Record<string,unknown>};
export type Boot = {workspace:Workspace;today:string;tasks:Task[];sessions:Session[];xp:{amount:number;source:string;createdAt:string}[];rewards:Reward[];templates:Template[]};
