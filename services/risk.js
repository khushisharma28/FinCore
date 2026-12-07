'use strict';
// Educational rules, not a production fraud model.
function assessRisk({amountMinor,recentCount=0,recentTotalMinor=0}) {
 for(const n of [amountMinor,recentCount,recentTotalMinor]) if(!Number.isSafeInteger(n)||n<0) throw new Error('Invalid risk input');
 if(amountMinor===0) throw new Error('Invalid risk input');
 const reasons=[];
 if(amountMinor>=1000000) reasons.push('HIGH_AMOUNT');
 if(recentCount>=5) reasons.push('HIGH_VELOCITY');
 if(recentTotalMinor+amountMinor>=2000000) reasons.push('HIGH_CUMULATIVE_AMOUNT');
 return {level:reasons.length>=2?'high':reasons.length?'review':'low',reasons};
}
module.exports={assessRisk};
