// A short-lived grant is armed only by the local Job Workspace's camera control.
exports.createJobCameraPolicy=function(expected,now=()=>Date.now()){
 const grants=new Map();
 const isJob=url=>typeof url==='string'&&url.split('#')[0]===expected&&/^#jobs(?:\/[-a-zA-Z0-9]{8,80})?$/.test(url.slice(url.indexOf('#')));
 function eligible(contents){return !!contents&&!contents.isDestroyed()&&isJob(contents.getURL());}
 function arm(contents){if(!eligible(contents))throw Error('Camera scanning is available only in the local Job Workspace.');grants.set(contents.id,now()+60000);return true;}
 function revoke(contents){if(contents)grants.delete(contents.id);}
 function scope(contents,details){return eligible(contents)&&grants.get(contents.id)>now()&&details?.isMainFrame===true&&typeof details.requestingUrl==='string'&&details.requestingUrl.split('#')[0]===expected;}
 return {arm,revoke,check(contents,permission,details){return permission==='media'&&details?.mediaType==='video'&&scope(contents,details);},request(contents,permission,details){return permission==='media'&&Array.isArray(details?.mediaTypes)&&details.mediaTypes.length===1&&details.mediaTypes[0]==='video'&&scope(contents,details);}};
};
