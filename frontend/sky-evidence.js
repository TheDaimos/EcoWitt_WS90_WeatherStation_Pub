/* V2.2.3 presentation evidence only. Does not change AIE or either engine. */
export function skyInterpretation({state='unavailable',communication='unbekannt',hasAstronomy=false,atmosphere='neutral'}={}){
 const connected=['online','eingeschraenkt'].includes(communication);
 const assessed=connected&&!['unknown','unavailable','disabled',''].includes(state);
 const label=hasAstronomy?'Astronomische Illustration':'Astronomische Grundlage fehlt';
 const reason=!connected?'AIE-Heartbeat fehlt oder ist zu alt; die Ursache ist ungeklärt. Gespeicherte Werte allein sind kein Lebenszeichen.':!assessed?'AIE liefert keine bewertete Wetterlage.':'AIE-Indizien und Sonnen-/Mondstand; die WS90 misst keine Bewölkung.';
 const note=hasAstronomy&&!assessed&&['night','stars','twilight'].includes(atmosphere)?'Sternenhimmel: astronomisch · Bewölkung unbekannt.':'';
 return {source:hasAstronomy?'astronomy':'unavailable',assessed,label,reason,note};
}
