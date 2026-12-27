import '../src/env.js';
import {db,workspace} from '../src/core.js';
workspace().then(()=>console.log('Workspace ready.')).finally(()=>db.$disconnect());
