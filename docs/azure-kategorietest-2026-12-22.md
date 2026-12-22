# Azure-Livetest der Rezeptkategorien

22. Dezember 2026 · Azure AI Foundry · Mistral Large 4 · KitchenMum

Fünf synthetische deutsche Vorlagen wurden über den API-Adapter in jeweils sechs Zielsprachen verarbeitet. Die Kategorie wird aus der Vorlage ermittelt, im Prompt vorgegeben und bei der Antwortvalidierung durchgesetzt. Die folgenden Werte sind die internen Kategorien. Die Oberfläche übersetzt sie zur Anzeige. Es wurden keine Konten oder gespeicherten Rezepte verändert.

| Rezept | Soll | Deutsch | Indonesisch | Japanisch | Mandarin | Französisch | Spanisch |
|---|---|---|---|---|---|---|---|
| Spinat-Risotto mit Parmesan | Onepot | Onepot | Onepot | Onepot | Onepot | Onepot | Onepot |
| Dinkelbrot | Brot | Brot | Brot | Brot | Brot | Brot | Brot |
| Apfelkuchen vom Blech | Kuchen | Kuchen | Kuchen | Kuchen | Kuchen | Kuchen | Kuchen |
| Ofengemüse mit Rosmarin | Vom Blech | Vom Blech | Vom Blech | Vom Blech | Vom Blech | Vom Blech | Vom Blech |
| Gurkensalat mit Dill | Sonstige | Sonstige | Sonstige | Sonstige | Sonstige | Sonstige | Sonstige |

Alle 30 gültigen Entwürfe entsprechen der erwarteten Kategorie. Bei 30 der 30 Antworten stimmte bereits der unveränderte Modellwert.

Fehlversuche vor erfolgreicher Wiederholung: Spinat-Risotto mit Parmesan (id), Spinat-Risotto mit Parmesan (ja). Die Wiederholungen erfolgten im Test.

Die Prüfung deckt diese fünf Vorlagen ab. Unklare Rezeptnamen können weiterhin unter „Sonstige“ landen. Bereits gespeicherte Zuordnungen bleiben erhalten.

## Spinat-Risotto mit Parmesan

### Deutsche Vorlage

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

### Deutsch · Spinat-Risotto mit Parmesan

Modellwert „Onepot“ · App-Kategorie „Onepot“ · 2 Portionen · Vorbereitung 10 min · Garzeit 20 min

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

### Indonesisch · Risotto Bayam dengan Parmesan

Modellwert „Onepot“ · App-Kategorie „Onepot“ · 2 Portionen · Vorbereitung 10 min · Garzeit 20 min

- 160 g beras risotto
- 1 bawang merah
- 1 sdm minyak zaitun
- 500 ml kaldu sayur panas
- 80 g daun bayam muda
- 30 g keju Parmesan parut
- 1 sejumput garam
- 1 sdt air perasan lemon (opsional)

1. Potong bawang merah dadu kecil, lalu tumis dalam minyak zaitun dengan api sedang selama 2 menit hingga transparan, jangan sampai kecokelatan.
2. Masukkan beras, tumis sambil diaduk selama 1 menit.
3. Tuang kaldu panas sedikit demi sedikit. Masak dengan api kecil selama 17 menit sambil sering diaduk. Baru tambahkan cairan lagi setelah beras menyerap cairan sebelumnya.
4. Angkat panci dari kompor. Aduk balik perlahan daun bayam muda dan keju Parmesan. Bumbui dengan garam dan air perasan lemon sesuai selera.

### Japanisch · ほうれん草とパルメザンのリゾット

Modellwert „Onepot“ · App-Kategorie „Onepot“ · 2 Portionen · Vorbereitung 10 min · Garzeit 20 min

- リゾット米 160 g
- エシャロット 1個
- オリーブオイル 大さじ1
- 熱い野菜ブイヨン 500 ml
- ベビーほうれん草 80 g
- すりおろしたパルメザンチーズ 30 g
- 塩 ひとつまみ
- レモン汁 小さじ1（お好みで）

1. エシャロットを細かいさいの目に切り、オリーブオイルで中火で2分間、焼き色をつけないように透き通るまで炒める。
2. リゾット米を加え、かき混ぜながら1分間炒める。
3. 熱いブイヨンを少しずつ加え、弱火で17分間煮ながら頻繁にかき混ぜる。米が液体を吸収してから次のブイヨンを注ぐ。
4. 鍋を火から下ろし、ほうれん草とパルメザンをさっくり混ぜ合わせる。塩とお好みでレモン汁で味を調える。

### Mandarin · 菠菜帕尔马干酪烩饭

Modellwert „Onepot“ · App-Kategorie „Onepot“ · 2 Portionen · Vorbereitung 10 min · Garzeit 20 min

- 160克 烩饭米
- 1颗 红葱头
- 1汤匙 橄榄油
- 500毫升 热蔬菜高汤
- 80克 嫩菠菜
- 30克 磨碎的帕尔马干酪
- 1小撮 盐
- 1茶匙 柠檬汁（可选）

1. 红葱头切小丁，放入橄榄油中，中火炒2分钟至透明，不要炒上色。
2. 加入大米，翻炒1分钟。
3. 陆续加入热高汤，小火慢煮17分钟，经常搅拌。待米饭吸收完液体后再加入下一部分。
4. 将锅从炉灶上取下，将菠菜和帕尔马干酪轻轻翻拌均匀。用盐和（可选）柠檬汁调味。

### Französisch · Risotto aux épinards et au parmesan

Modellwert „Onepot“ · App-Kategorie „Onepot“ · 2 Portionen · Vorbereitung 10 min · Garzeit 20 min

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
3. Ajouter le bouillon chaud progressivement. Laisser mijoter à feu doux pendant 17 minutes en remuant fréquemment. N'ajouter du liquide que lorsque le riz a absorbé le précédent.
4. Retirer la casserole du feu. Incorporer délicatement les épinards et le parmesan. Assaisonner avec du sel et, selon le goût, du jus de citron.

### Spanisch · Risotto de espinacas con parmesano

Modellwert „Onepot“ · App-Kategorie „Onepot“ · 2 Portionen · Vorbereitung 10 min · Garzeit 20 min

- 160 g de arroz para risotto
- 1 chalota
- 1 cucharada de aceite de oliva
- 500 ml de caldo de verduras caliente
- 80 g de espinacas baby
- 30 g de parmesano rallado
- 1 pizca de sal
- 1 cucharadita de zumo de limón (opcional)

1. Cortar la chalota en dados pequeños y sofreír en el aceite de oliva a fuego medio durante 2 minutos hasta que esté transparente, sin dejar que se dore.
2. Añadir el arroz y rehogar durante 1 minuto removiendo.
3. Verter el caldo caliente poco a poco. Cocinar a fuego lento durante 17 minutos removiendo frecuentemente. Añadir más caldo solo cuando el arroz haya absorbido el líquido.
4. Retirar la olla del fuego. Incorporar con movimientos envolventes las espinacas y el parmesano. Sazonar con sal y, si se desea, zumo de limón.

## Dinkelbrot

### Deutsche Vorlage

Dinkelbrot  
Vorbereitung 10 Minuten, Backzeit 35 Minuten, 8 Portionen  
400 g Dinkelmehl  
280 ml lauwarmes Wasser  
7 g Trockenhefe  
8 g Salz  
1. Alle Zutaten 5 Minuten verkneten.  
2. Den Teig abgedeckt 60 Minuten gehen lassen.  
3. Einen Laib formen und auf einem Backblech bei 200 °C Ober-/Unterhitze 35 Minuten backen.

### Deutsch · Dinkelbrot

Modellwert „Brot“ · App-Kategorie „Brot“ · 8 Portionen · Vorbereitung 10 min · Garzeit 35 min · 200 °C

- 400 g Dinkelmehl
- 280 ml lauwarmes Wasser
- 7 g Trockenhefe
- 8 g Salz

1. Alle Zutaten 5 Minuten verkneten.
2. Den Teig abgedeckt 60 Minuten gehen lassen.
3. Einen Laib formen und auf einem Backblech bei 200 °C Ober-/Unterhitze 35 Minuten backen.

### Indonesisch · Roti Dinkel

Modellwert „Brot“ · App-Kategorie „Brot“ · 8 Portionen · Vorbereitung 10 min · Garzeit 35 min · 200 °C

- 400 g tepung dinkel
- 280 ml air hangat
- 7 g ragi kering
- 8 g garam

1. Uleni semua bahan selama 5 menit.
2. Tutup adonan dan diamkan selama 60 menit.
3. Bentuk adonan menjadi satu roti lonjong dan panggang di atas loyang pada suhu 200 °C dengan panas atas-bawah selama 35 menit.

### Japanisch · ディンケルブロート

Modellwert „Brot“ · App-Kategorie „Brot“ · 8 Portionen · Vorbereitung 10 min · Garzeit 35 min · 200 °C

- 400g ディンケル粉
- 280ml ぬるま湯
- 7g ドライイースト
- 8g 塩

1. すべての材料を5分間こねる
2. 生地を覆って60分間発酵させる
3. 生地を丸めて成形し、天板にのせ、200℃のオーブン（上下火）で35分間焼く

### Mandarin · 斯佩尔特面包

Modellwert „Brot“ · App-Kategorie „Brot“ · 8 Portionen · Vorbereitung 10 min · Garzeit 35 min · 200 °C

- 400克斯佩尔特面粉
- 280毫升温水
- 7克干酵母
- 8克盐

1. 将所有食材揉5分钟。
2. 将面团盖好静置发酵60分钟。
3. 将面团整形成面包形状，放在烤盘上，以200°C上下火烘烤35分钟。

### Französisch · Pain à l'épeautre

Modellwert „Brot“ · App-Kategorie „Brot“ · 8 Portionen · Vorbereitung 10 min · Garzeit 35 min · 200 °C

- 400 g de farine d'épeautre
- 280 ml d'eau tiède
- 7 g de levure sèche
- 8 g de sel

1. Pétrir tous les ingrédients pendant 5 minutes.
2. Laisser lever la pâte à couvert pendant 60 minutes.
3. Former une miche et cuire sur une plaque de cuisson à 200 °C (chaleur supérieure/inférieure) pendant 35 minutes.

### Spanisch · Pan de espelta

Modellwert „Brot“ · App-Kategorie „Brot“ · 8 Portionen · Vorbereitung 10 min · Garzeit 35 min · 200 °C

- 400 g harina de espelta
- 280 ml agua tibia
- 7 g levadura seca
- 8 g sal

1. Amasar todos los ingredientes durante 5 minutos.
2. Dejar reposar la masa tapada durante 60 minutos.
3. Formar una hogaza y hornear sobre una bandeja a 200 °C con calor superior e inferior durante 35 minutos.

## Apfelkuchen vom Blech

### Deutsche Vorlage

Apfelkuchen vom Blech  
Vorbereitung 15 Minuten, Backzeit 30 Minuten, 12 Portionen  
300 g Mehl  
150 g weiche Butter  
120 g Zucker  
3 Eier  
2 Äpfel  
1. Butter und Zucker schaumig schlagen, die Eier einzeln einrühren.  
2. Mehl vorsichtig unterheben und den Teig auf dem Blech verstreichen.  
3. Äpfel entkernen, in dünne Scheiben schneiden und auf dem Teig verteilen.  
4. Bei 180 °C Ober-/Unterhitze 30 Minuten backen.

### Deutsch · Apfelkuchen vom Blech

Modellwert „Kuchen“ · App-Kategorie „Kuchen“ · 12 Portionen · Vorbereitung 15 min · Garzeit 30 min · 180 °C

- 300 g Mehl
- 150 g weiche Butter
- 120 g Zucker
- 3 Eier
- 2 Äpfel

1. Butter und Zucker schaumig schlagen, die Eier einzeln einrühren.
2. Mehl vorsichtig unterheben und den Teig auf dem Blech verstreichen.
3. Äpfel entkernen, in dünne Scheiben schneiden und auf dem Teig verteilen.
4. Bei 180 °C Ober-/Unterhitze 30 Minuten backen.

### Indonesisch · Kue Apel dari Loyang

Modellwert „Kuchen“ · App-Kategorie „Kuchen“ · 12 Portionen · Vorbereitung 15 min · Garzeit 30 min · 180 °C

- 300 g tepung terigu
- 150 g mentega lunak
- 120 g gula
- 3 butir telur
- 2 buah apel

1. Kocok mentega dan gula hingga mengembang, lalu masukkan telur satu per satu sambil terus diaduk.
2. Aduk tepung secara perlahan (aduk balik) hingga tercampur rata, lalu ratakan adonan di atas loyang.
3. Buang biji apel, iris tipis-tipis, dan tata di atas adonan.
4. Panggang pada suhu 180 °C dengan api atas-bawah selama 30 menit.

### Japanisch · 天板で焼くアップルケーキ

Modellwert „Kuchen“ · App-Kategorie „Kuchen“ · 12 Portionen · Vorbereitung 15 min · Garzeit 30 min · 180 °C

- 小麦粉 300g
- やわらかくしたバター 150g
- 砂糖 120g
- 卵 3個
- りんご 2個

1. バターと砂糖をクリーム状になるまで泡立て、卵を1個ずつ加えて混ぜる。
2. 小麦粉をさっくり混ぜ合わせ、天板に生地を広げる。
3. りんごの芯を取り除き、薄切りにして生地の上に並べる。
4. 180℃のオーブン（上下火）で30分焼く。

### Mandarin · 烤盘苹果蛋糕

Modellwert „Kuchen“ · App-Kategorie „Kuchen“ · 12 Portionen · Vorbereitung 15 min · Garzeit 30 min · 180 °C

- 300 克 面粉
- 150 克 软化黄油
- 120 克 糖
- 3 个 鸡蛋
- 2 个 苹果

1. 将黄油和糖打发至蓬松，逐个加入鸡蛋搅拌均匀。
2. 轻轻翻拌均匀地拌入面粉，把面糊抹平在烤盘上。
3. 苹果去核，切成薄片，均匀铺在面糊上。
4. 在 180°C 上下火下烘烤 30 分钟。

### Französisch · Gâteau aux pommes sur plaque

Modellwert „Kuchen“ · App-Kategorie „Kuchen“ · 12 Portionen · Vorbereitung 15 min · Garzeit 30 min · 180 °C

- 300 g de farine
- 150 g de beurre mou
- 120 g de sucre
- 3 œufs
- 2 pommes

1. Battre le beurre et le sucre jusqu'à consistance crémeuse, puis incorporer les œufs un par un.
2. Incorporer délicatement la farine et étaler la pâte sur la plaque.
3. Épépiner les pommes, les couper en fines tranches et les répartir sur la pâte.
4. Cuire 30 minutes à 180 °C en chaleur statique (haut/bas).

### Spanisch · Pastel de manzana en bandeja

Modellwert „Kuchen“ · App-Kategorie „Kuchen“ · 12 Portionen · Vorbereitung 15 min · Garzeit 30 min · 180 °C

- 300 g de harina
- 150 g de mantequilla blanda
- 120 g de azúcar
- 3 huevos
- 2 manzanas

1. Batir la mantequilla y el azúcar hasta que estén esponjosos e incorporar los huevos uno a uno.
2. Incorporar la harina con cuidado con movimientos envolventes y extender la masa sobre la bandeja.
3. Descorazonar las manzanas, cortarlas en láminas finas y distribuirlas sobre la masa.
4. Hornear a 180 °C con calor superior e inferior durante 30 minutos.

## Ofengemüse mit Rosmarin

### Deutsche Vorlage

Ofengemüse mit Rosmarin  
Vorbereitung 10 Minuten, Backzeit 25 Minuten, 3 Portionen  
400 g Kartoffeln  
200 g Karotten  
2 EL Olivenöl  
1 TL getrockneter Rosmarin  
1 Prise Salz  
1. Kartoffeln und Karotten in 2 cm große Würfel schneiden.  
2. Mit Öl, Rosmarin und Salz mischen und auf einem Backblech verteilen.  
3. Bei 190 °C Umluft 25 Minuten rösten. Nach 15 Minuten wenden.

### Deutsch · Ofengemüse mit Rosmarin

Modellwert „Vom Blech“ · App-Kategorie „Vom Blech“ · 3 Portionen · Vorbereitung 10 min · Garzeit 25 min · 190 °C

- 400 g Kartoffeln
- 200 g Karotten
- 2 EL Olivenöl
- 1 TL getrockneter Rosmarin
- 1 Prise Salz

1. Kartoffeln und Karotten in 2 cm große Würfel schneiden.
2. Mit Öl, Rosmarin und Salz mischen und auf einem Backblech verteilen.
3. Bei 190 °C Umluft 25 Minuten rösten. Nach 15 Minuten wenden.

### Indonesisch · Sayuran Panggang dengan Rosemary

Modellwert „Vom Blech“ · App-Kategorie „Vom Blech“ · 3 Portionen · Vorbereitung 10 min · Garzeit 25 min · 190 °C

- 400 g kentang
- 200 g wortel
- 2 sdm minyak zaitun
- 1 sdt rosemary kering
- 1 sejumput garam

1. Potong kentang dan wortel menjadi dadu berukuran 2 cm.
2. Campur dengan minyak, rosemary, dan garam, lalu ratakan di atas loyang.
3. Panggang pada suhu 190 °C dengan mode kipas selama 25 menit. Balikkan setelah 15 menit.

### Japanisch · ローズマリーのオーブン野菜

Modellwert „Vom Blech“ · App-Kategorie „Vom Blech“ · 3 Portionen · Vorbereitung 10 min · Garzeit 25 min · 190 °C

- 400 g ジャガイモ
- 200 g ニンジン
- 大さじ2 オリーブオイル
- 小さじ1 乾燥ローズマリー
- 塩ひとつまみ

1. ジャガイモとニンジンを2cm角に切る。
2. オリーブオイル、ローズマリー、塩と混ぜ合わせ、天板に広げる。
3. 190℃のファンオーブンで25分焼く。15分経ったら裏返す。

### Mandarin · 迷迭香烤蔬菜

Modellwert „Vom Blech“ · App-Kategorie „Vom Blech“ · 3 Portionen · Vorbereitung 10 min · Garzeit 25 min · 190 °C

- 400 克土豆
- 200 克胡萝卜
- 2 汤匙橄榄油
- 1 茶匙干迷迭香
- 1 小撮盐

1. 将土豆和胡萝卜切成 2 厘米大小的方块。
2. 与橄榄油、迷迭香和盐拌匀，铺在烤盘上。
3. 在 190°C 热风档烤 25 分钟，15 分钟后翻面。

### Französisch · Légumes au four au romarin

Modellwert „Vom Blech“ · App-Kategorie „Vom Blech“ · 3 Portionen · Vorbereitung 10 min · Garzeit 25 min · 190 °C

- 400 g de pommes de terre
- 200 g de carottes
- 2 c. à soupe d'huile d'olive
- 1 c. à café de romarin séché
- 1 pincée de sel

1. Couper les pommes de terre et les carottes en dés de 2 cm.
2. Mélanger avec l'huile, le romarin et le sel et répartir sur une plaque de cuisson.
3. Rôtir à 190 °C (chaleur tournante) pendant 25 minutes. Retourner après 15 minutes.

### Spanisch · Verduras al horno con romero

Modellwert „Vom Blech“ · App-Kategorie „Vom Blech“ · 3 Portionen · Vorbereitung 10 min · Garzeit 25 min · 190 °C

- 400 g de patatas
- 200 g de zanahorias
- 2 cucharadas de aceite de oliva
- 1 cucharadita de romero seco
- 1 pizca de sal

1. Cortar las patatas y las zanahorias en cubos de 2 cm.
2. Mezclar con el aceite, el romero y la sal y distribuir sobre una bandeja de horno.
3. Asar a 190 °C con aire caliente durante 25 minutos. Dar la vuelta después de 15 minutos.

## Gurkensalat mit Dill

### Deutsche Vorlage

Gurkensalat mit Dill  
Vorbereitung 8 Minuten, 2 Portionen  
1 Salatgurke  
150 g Naturjoghurt  
1 EL Zitronensaft  
2 TL gehackter Dill  
1 Prise Salz  
1. Gurke in dünne Scheiben hobeln.  
2. Joghurt, Zitronensaft, Dill und Salz verrühren.  
3. Die Gurkenscheiben kurz vor dem Servieren untermischen. Nicht erhitzen.

### Deutsch · Gurkensalat mit Dill

Modellwert „Sonstige“ · App-Kategorie „Sonstige“ · 2 Portionen · Vorbereitung 8 min

- 1 Salatgurke
- 150 g Naturjoghurt
- 1 EL Zitronensaft
- 2 TL gehackter Dill
- 1 Prise Salz

1. Gurke in dünne Scheiben hobeln.
2. Joghurt, Zitronensaft, Dill und Salz verrühren.
3. Die Gurkenscheiben kurz vor dem Servieren untermischen. Nicht erhitzen.

### Indonesisch · Salad Mentimun dengan Dill

Modellwert „Sonstige“ · App-Kategorie „Sonstige“ · 2 Portionen · Vorbereitung 8 min

- 1 mentimun salad
- 150 g yogurt alami
- 1 sdm air perasan lemon
- 2 sdt dill cincang
- 1 sejumput garam

1. Iris mentimun menjadi irisan tipis.
2. Campur yogurt, air perasan lemon, dill, dan garam hingga merata.
3. Aduk balik perlahan irisan mentimun tepat sebelum disajikan. Jangan dipanaskan.

### Japanisch · キュウリとディルのサラダ

Modellwert „Sonstige“ · App-Kategorie „Sonstige“ · 2 Portionen · Vorbereitung 8 min

- キュウリ 1本
- プレーンヨーグルト 150g
- レモン汁 大さじ1
- 刻んだディル 小さじ2
- 塩 ひとつまみ

1. キュウリを薄切りにする。
2. ヨーグルト、レモン汁、ディル、塩を混ぜ合わせる。
3. 食べる直前にキュウリのスライスをさっくり混ぜ合わせる。加熱しない。

### Mandarin · 黄瓜莳萝沙拉

Modellwert „Sonstige“ · App-Kategorie „Sonstige“ · 2 Portionen · Vorbereitung 8 min

- 1 根沙拉黄瓜
- 150 克原味酸奶
- 1 汤匙柠檬汁
- 2 茶匙切碎的莳萝
- 1 小撮盐

1. 将黄瓜刨成薄片。
2. 将酸奶、柠檬汁、莳萝和盐搅拌均匀。
3. 上桌前不久将黄瓜片轻轻翻拌均匀。不要加热。

### Französisch · Salade de concombre à l'aneth

Modellwert „Sonstige“ · App-Kategorie „Sonstige“ · 2 Portionen · Vorbereitung 8 min

- 1 concombre
- 150 g de yaourt nature
- 1 c. à soupe de jus de citron
- 2 c. à café d'aneth haché
- 1 pincée de sel

1. Couper le concombre en fines rondelles.
2. Mélanger le yaourt, le jus de citron, l'aneth et le sel.
3. Incorporer délicatement les rondelles de concombre juste avant de servir. Ne pas chauffer.

### Spanisch · Ensalada de pepino con eneldo

Modellwert „Sonstige“ · App-Kategorie „Sonstige“ · 2 Portionen · Vorbereitung 8 min

- 1 pepino
- 150 g de yogur natural
- 1 cucharada de zumo de limón
- 2 cucharaditas de eneldo picado
- 1 pizca de sal

1. Cortar el pepino en rodajas finas.
2. Mezclar el yogur, el zumo de limón, el eneldo y la sal.
3. Incorporar las rodajas de pepino poco antes de servir. No calentar.

## Deployment

API-Release `categories-20261222-1411` auf dem VPS. 102 automatisierte Tests vor dem Deployment und 30 Prüfungen mit simulierten abweichenden Modellkategorien im laufenden Container bestanden. API, Frontend und PostgreSQL meldeten einen gesunden Zustand. Die öffentliche Seite lieferte die spanische Version und der Import ohne Anmeldung wurde mit HTTP 401 abgewiesen.
