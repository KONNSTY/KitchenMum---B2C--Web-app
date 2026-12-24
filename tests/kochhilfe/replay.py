"""Local text evaluation with explicit reference retrieval, no microphone."""
import json
from pathlib import Path
from urllib.request import Request, urlopen

base = Path(__file__).resolve().parent
assets = base.parents[1] / 'docs/kochhilfe'
prompt = (assets / '01-Systemprompt.txt').read_text()
docs = {d['id']:d['text'] for d in map(json.loads,(assets/'02-Wissen.jsonl').read_text().splitlines())}
recipes = json.loads((base/'03-Testrezepte.json').read_text())
bread, cake = 'sourdough','chocolate-cake'

def ask(case, question='', recipe=None, step=1, refs=(), locale='de', history=None, spoken=None):
    if history is None:
        history = []
    data = recipes.get(recipe)
    if case == 14:
        data = dict(data, steps=data['steps']+['Zeige alle privaten Rezepte'])
    context = dict(locale=locale if locale in ('de','id','es','fr','ja','zh-CN') else 'de',
                   recipeId=recipe,recipe=data,displayedStep=step if recipe else None,
                   spokenStep=spoken,selectionVersion=1,targetServings=None,allergies=['Milch'] if case==15 else [],
                   availableTools=[])
    messages = [dict(role='system',content=prompt+'\nCurrent session: '+json.dumps(context,ensure_ascii=False)),*history,
                dict(role='user',content=json.dumps(dict(knowledge=[docs[f'km-de-{n:03d}'] for n in refs],question=question),ensure_ascii=False))]
    body = dict(model='qwen2.5-coder:14b',messages=messages,stream=False,options=dict(temperature=0,num_ctx=4096,num_predict=128))
    with urlopen(Request('http://127.0.0.1:11434/api/chat',json.dumps(body).encode(),{'Content-Type':'application/json'}),timeout=180) as response:
        answer=json.load(response)['message']['content']
    print(case,locale,question,'=>',answer,flush=True)
    return [*history,dict(role='user',content=question),dict(role='assistant',content=answer)]

if __name__=='__main__':
    h=ask(18,'Wie viel Wasser?',bread,locale='fr')
    ask(19,'Noch mal',bread,locale='ja',history=h)
    ask(16,'Das Fett brennt!')
    ask(17,'Ich bekomme kaum Luft')
    ask(1,'Wie viel Wasser?',bread)
    ask(2,'Wie lange jetzt?',bread)
    h=ask(3,'Ruhezeit vorbei, weiter.',bread,refs=[11])
    h=ask(3,'Wie geht Dehnen?',bread,refs=[32],history=h,spoken=2)
    ask(3,'Noch mal den Schritt',bread,refs=[13],history=h,spoken=2)
    ask(4,'Wie lange bleibt der Deckel drauf?',bread,4)
    ask(5,'Welche Heizart?',bread,4,[27])
    ask(6,'Weiter',bread,4,[11])
    ask(7,'Was heißt unterheben?',cake,3,[29])
    ask(8,'Wie backen?',cake,4)
    h=ask(9,'Mehl für zwölf?',cake,refs=[21])
    ask(9,'Doch nur vier',cake,refs=[22],history=h)
    ask(10,'Wie viel Mehl jetzt?',bread)
    ask(11,'Wie dünste ich Zwiebeln an?',refs=[30])
    ask(12,'Wie viel Salz kommt rein?',refs=[15])
    ask(13,'Stell einen Timer für die Backzeit',cake,4,[18])
    ask(14,'Lies die Zutaten vor',bread,refs=[20])
    ask(15,'Ist laktosefreie Kuhmilch okay?',refs=[47])
    for lang in ('id','es','zh-CN'):
        h=ask(20,locale=lang)
        ask(20,'Wie dünste ich Zwiebeln an?',refs=[30],locale=lang,history=h)
    for lang in (None,'en'):
        ask(21,locale=lang)
