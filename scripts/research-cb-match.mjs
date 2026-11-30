import {getPlayerProfile} from '../src/providers.js';
for(const id of ['12201','1484113'])try{const {data}=await getPlayerProfile(id);console.log('PROFILE_VERIFIED',JSON.stringify({id,published:data.publishedPlayerId,name:data.name,imageUrl:data.imageUrl,personalInfo:data.personalInfo,career:data.careerStats}));}catch(e){console.log('PROFILE_ERROR',id,e.message)}
