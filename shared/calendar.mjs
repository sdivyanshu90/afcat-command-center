const ist=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'});
export const dateKey=instant=>ist.format(instant);

export const challenges=[
  {title:'Daily 10 GK',subject:'ga',topic:'',count:10},
  {title:'Daily defence quiz',subject:'ga',topic:'Defence',count:5},
  {title:'Daily English vocabulary',subject:'en',topic:'Synonyms and Antonyms',count:4},
  {title:'Weekly mixed challenge',subject:'',topic:'',count:20},
  {title:'Weekend revision',subject:'',topic:'',count:10}
];
export function challengeKey(title,now) {
  const local=new Date(dateKey(now)+'T00:00:00Z');
  if(title.startsWith('Weekly')) local.setUTCDate(local.getUTCDate()-(local.getUTCDay()+6)%7);
  if(title.startsWith('Weekend')) local.setUTCDate(local.getUTCDate()-(local.getUTCDay()+1)%7);
  return 'challenge:'+title+':'+local.toISOString().slice(0,10);
}
