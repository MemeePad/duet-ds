import {upload} from './cartridges.js';
self.onmessage=async({data:{config,game}})=>{
  try {
    const entry=await upload(config,game,progress=>self.postMessage({progress}));
    self.postMessage({entry});
  } catch(error) {
    self.postMessage({error:error.message});
  }
};
