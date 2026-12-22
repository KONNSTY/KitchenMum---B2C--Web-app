# KitchenMum · Azure-Livetest vom 22. Dezember 2026

Getestet über den Backend-Adapter mit Azure AI Foundry und `mistral-large-4-latest`. Das deutsche Testrezept ist synthetisch. Der Test verwendet keine Nutzerkonten und speichert keine Rezepte in der Datenbank. Die Ausgaben unten stammen aus dem jeweils letzten Lauf der Sprachversion.

## Befunde

- Nach der Überarbeitung stimmen in allen sechs Ausgaben die acht Zutaten mit Mengen, die vier Arbeitsschritte und ihre Reihenfolge, die zwei Portionen sowie Vorbereitung und Kochzeit. Die Zeiten im Topf ergeben 2 + 1 + 17 Minuten. Keine Temperatur wurde erfunden.
- Indonesisch erforderte zwei Korrekturrunden. Der erste Versuch nannte gekochten Reis und Limettensaft, der zweite ließ die Reissorte weg. Die letzte Ausgabe enthält ausdrücklich „beras risotto“ und „air perasan lemon“.
- Japanisch und Mandarin unterscheiden nun zwischen Bräunen und Anbrennen. Die japanische Kurzbeschreibung kennzeichnet den Zitronensaft als optional. Französisch und Spanisch beschreiben kleine Würfel genauer.
- Die Kategorie ist uneinheitlich. Das Modell wählte Onepot oder Sonstige. Das Rezept nennt keine Kategorie. Der Test umfasst ein Gericht und belegt keine fehlerfreie Übersetzung beliebiger Texte.

## Vorlage

Spinat-Risotto mit Parmesan  
2 Portionen, Vorbereitung 10 Minuten, Kochzeit 20 Minuten  
160 g Risottoreis  
1 Schalotte  
1 EL Olivenöl  
500 ml heiße Gemüsebrühe  
80 g Babyspinat  
30 g geriebener Parmesan  
1 Prise Salz  
1 TL Zitronensaft (optional)  
  
1. Schalotte fein würfeln und im Olivenöl bei mittlerer Hitze 2 Minuten glasig dünsten, nicht bräunen.  
2. Reis dazugeben und 1 Minute unter Rühren anschwitzen.  
3. Heiße Brühe nach und nach zugeben. Bei kleiner Hitze 17 Minuten köcheln lassen und häufig umrühren. Erst nachgießen, wenn der Reis die Flüssigkeit aufgenommen hat.  
4. Topf vom Herd nehmen. Spinat und Parmesan vorsichtig unterheben. Mit Salz und nach Wunsch Zitronensaft abschmecken.

## Deutsch · Spinat-Risotto mit Parmesan

Cremiges Risotto mit Babyspinat und Parmesan, abgeschmeckt mit Salz und optional Zitronensaft.

Kategorie Onepot · 2 Portionen · 10 Min. Vorbereitung · 20 Min. Kochzeit

- 160 g Risottoreis
- 1 Schalotte
- 1 EL Olivenöl
- 500 ml heiße Gemüsebrühe
- 80 g Babyspinat
- 30 g geriebener Parmesan
- 1 Prise Salz
- 1 TL Zitronensaft (optional)

1. Schalotte fein würfeln und im Olivenöl bei mittlerer Hitze 2 Minuten glasig dünsten, nicht bräunen.
2. Reis dazugeben und 1 Minute unter Rühren anschwitzen.
3. Heiße Brühe nach und nach zugeben. Bei kleiner Hitze 17 Minuten köcheln lassen und häufig umrühren. Erst nachgießen, wenn der Reis die Flüssigkeit aufgenommen hat.
4. Topf vom Herd nehmen. Spinat und Parmesan vorsichtig unterheben. Mit Salz und nach Wunsch Zitronensaft abschmecken.

## Indonesisch · Risotto Bayam dengan Parmesan

Risotto bertekstur lembut dengan daun bayam muda dan keju parmesan, dimasak perlahan dengan kaldu sayur panas.

Kategorie Sonstige · 2 Portionen · 10 Min. Vorbereitung · 20 Min. Kochzeit

- 160 g beras risotto
- 1 bawang merah
- 1 sdm minyak zaitun
- 500 ml kaldu sayur panas
- 80 g daun bayam muda
- 30 g keju parmesan parut
- 1 sejumput garam
- 1 sdt air perasan lemon (opsional)

1. Potong bawang merah menjadi dadu kecil dan tumis dalam minyak zaitun dengan api sedang selama 2 menit hingga transparan, jangan sampai kecokelatan.
2. Tambahkan beras dan tumis sambil diaduk selama 1 menit.
3. Tambahkan kaldu panas sedikit demi sedikit. Masak dengan api kecil selama 17 menit dan sering diaduk. Tuang lagi hanya setelah beras menyerap cairan.
4. Angkat panci dari kompor. Aduk balik perlahan daun bayam muda dan keju parmesan. Bumbui dengan garam dan air perasan lemon sesuai selera.

## Japanisch · ほうれん草とパルメザンのリゾット

クリーミーなリゾットにベビーほうれん草とすりおろしたパルメザンチーズを加えた、風味豊かな一品。レモン汁はお好みで加えて爽やかに仕上げます。

Kategorie Sonstige · 2 Portionen · 10 Min. Vorbereitung · 20 Min. Kochzeit

- リゾット米 160g
- エシャロット 1個
- オリーブオイル 大さじ1
- 熱い野菜ブイヨン 500ml
- ベビーほうれん草 80g
- すりおろしたパルメザンチーズ 30g
- 塩 ひとつまみ
- レモン汁 小さじ1（お好みで）

1. エシャロットを細かいさいの目に切り、オリーブオイルで中火で2分、焼き色をつけないように透き通るまで炒める。
2. 米を加え、かき混ぜながら1分炒める。
3. 熱いブイヨンを少しずつ加える。弱火で17分煮て、頻繁にかき混ぜる。米が液体を吸収してから次を注ぐ。
4. 鍋を火から下ろす。ほうれん草とパルメザンをさっくり混ぜ合わせる。塩とお好みでレモン汁で味を調える。

## Mandarin (vereinfacht) · 菠菜帕尔马干酪意大利烩饭

奶油般顺滑的意大利烩饭，搭配鲜嫩菠菜与风味浓郁的帕尔马干酪。

Kategorie Sonstige · 2 Portionen · 10 Min. Vorbereitung · 20 Min. Kochzeit

- 160克意大利烩饭米
- 1颗红葱头
- 1汤匙橄榄油
- 500毫升热蔬菜高汤
- 80克嫩菠菜
- 30克磨碎的帕尔马干酪
- 1小撮盐
- 1茶匙柠檬汁（可选）

1. 红葱头切小丁，放入橄榄油中，中火炒2分钟至透明，不要炒上色。
2. 加入大米，翻炒1分钟。
3. 分次加入热高汤。小火慢煮17分钟，经常搅拌。待米饭吸收完液体后再倒入下一批。
4. 将锅从火上取下。将菠菜和帕尔马干酪轻轻翻拌均匀。用盐和（可选的）柠檬汁调味。

## Französisch · Risotto aux épinards et au parmesan

Un risotto crémeux préparé avec du riz à risotto, des jeunes pousses d'épinards et du parmesan, mijoté dans un bouillon de légumes chaud.

Kategorie Sonstige · 2 Portionen · 10 Min. Vorbereitung · 20 Min. Kochzeit

- 160 g de riz à risotto
- 1 échalote
- 1 c. à soupe d'huile d'olive
- 500 ml de bouillon de légumes chaud
- 80 g de jeunes pousses d'épinards
- 30 g de parmesan râpé
- 1 pincée de sel
- 1 c. à café de jus de citron (facultatif)

1. Couper l'échalote en petits dés et la faire revenir dans l'huile d'olive à feu moyen pendant 2 minutes jusqu'à transparence, sans coloration.
2. Ajouter le riz et faire revenir 1 minute en remuant.
3. Verser le bouillon chaud petit à petit. Laisser mijoter à feu doux pendant 17 minutes en remuant fréquemment. N'ajouter du liquide que lorsque le riz a absorbé le précédent.
4. Retirer la casserole du feu. Incorporer délicatement les épinards et le parmesan. Assaisonner avec le sel et, au goût, le jus de citron.

## Spanisch · Risotto de espinacas con parmesano

Risotto cremoso preparado con arroz, caldo de verduras caliente, espinacas frescas y parmesano rallado, aromatizado opcionalmente con jugo de limón.

Kategorie Onepot · 2 Portionen · 10 Min. Vorbereitung · 20 Min. Kochzeit

- 160 g de arroz para risotto
- 1 chalota
- 1 cucharada de aceite de oliva
- 500 ml de caldo de verduras caliente
- 80 g de espinacas baby
- 30 g de queso parmesano rallado
- 1 pizca de sal
- 1 cucharadita de jugo de limón (opcional)

1. Cortar la chalota en dados pequeños y sofreír en el aceite de oliva a fuego medio durante 2 minutos hasta que esté transparente, sin dejar que se dore.
2. Añadir el arroz y rehogar durante 1 minuto removiendo.
3. Verter el caldo caliente poco a poco. Cocinar a fuego lento durante 17 minutos removiendo frecuentemente. Añadir más caldo solo cuando el arroz haya absorbido el líquido.
4. Retirar la olla del fuego. Incorporar con movimientos envolventes las espinacas y el parmesano. Sazonar con sal y, si se desea, jugo de limón.

## Auslieferung

VPS-Release `i18n-20261222-1116` mit Frontend und API. Die 55 Backendtests des Release-Stands und der Produktionsbuild waren erfolgreich. Frontend, API und PostgreSQL meldeten nach der Umstellung einen gesunden Status. Auf kitchenmum.com wurden alle sechs Sprachen im Browser bei 375 Pixeln Breite geprüft. Die indonesische Auswahl blieb auf der Anmeldeseite erhalten. Der geschlossene Pilot und die deaktivierte Zahlungsfunktion bleiben bestehen. Der Modelltest lief über den Adapter, ohne Anmeldung und ohne Speichern im Nutzerkonto.
