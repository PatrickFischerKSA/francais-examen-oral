importScripts("grammalecte/graphspell/helpers.js");
importScripts("grammalecte/graphspell/str_transform.js");
importScripts("grammalecte/graphspell/char_player.js");
importScripts("grammalecte/graphspell/suggest.js");
importScripts("grammalecte/graphspell/ibdawg.js");
importScripts("grammalecte/graphspell/spellchecker.js");
importScripts("grammalecte/text.js");
importScripts("grammalecte/graphspell/tokenizer.js");
importScripts("grammalecte/fr/conj.js");
importScripts("grammalecte/fr/mfsp.js");
importScripts("grammalecte/fr/phonet.js");
importScripts("grammalecte/fr/cregex.js");
importScripts("grammalecte/fr/gc_options.js");
importScripts("grammalecte/fr/gc_rules.js");
importScripts("grammalecte/fr/gc_rules_graph.js");
importScripts("grammalecte/fr/gc_engine.js");
importScripts("grammalecte/fr/lexicographe.js");
importScripts("grammalecte/tests.js");
// Local worker adapter for Grammalecte 1.10 (GPLv3).
conj.init(helpers.loadFile('grammalecte/fr/conj_data.json'))
phonet.init(helpers.loadFile('grammalecte/fr/phonet_data.json'))
mfsp.init(helpers.loadFile('grammalecte/fr/mfsp_data.json'))
gc_engine.load('JavaScript','sCSS','grammalecte/graphspell/_dictionaries')
const dictionary=gc_engine.getSpellChecker()
onmessage=({data:{id,s}})=>{
 try{
  const errors=gc_engine.parse(s,'FR',false,null,false)
  for(const token of dictionary.parseParagraph(s).slice(0,4)){
   if(token.sValue.length>35||errors.some(e=>e.nStart<token.nEnd&&e.nEnd>token.nStart))continue
   const suggestions=dictionary.suggest(token.sValue,4).next().value||[]
   errors.push({...token,sMessage:'Schreibweise prüfen. Namen können im Wörterbuch fehlen.',aSuggestions:suggestions})
  }
  postMessage({id,errors})
 }catch(e){postMessage({id,error:String(e)})}
}
