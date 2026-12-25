// BEAUTY AI 共用成分功效資料庫
// 參考：https://cosmileeurope.eu/
// 參考：https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-ingredient-database_en
// 成分用途不等同於成品功效保證。

export type IngredientProfile = {
  tags: string[];
  description: string;
};

const entries = `
1,2-hexanediol|ethylhexylglycerin|caprylyl glycol|1,2-己二醇|乙基己基甘油|辛甘醇;保濕補水、防腐輔助;常用於保濕及協助配方防腐系統；是否具足夠防腐效果須經成品測試。
propanediol|butylene glycol|pentylene glycol|methylpropanediol|1,3-丙二醇|丁二醇|戊二醇|甲基丙二醇;保濕補水、溶劑載體;多元醇類，兼具吸濕保濕及幫助其他成分溶解的配方用途。
3-o-ethyl ascorbic acid|ascorbyl tetraisopalmitate|sodium ascorbyl phosphate|四異棕櫚酸抗壞血酸酯|抗壞血酸磷酸酯鈉;抗氧化保養、提亮膚色;維生素 C 衍生物，常用於改善暗沉與抗氧化型配方；不同衍生物的穩定性、轉化及實證程度不同。
bis-ethylhexyloxyphenol methoxyphenyl triazine|diethylamino hydroxybenzoyl hexyl benzoate|diethylhexyl butamido triazone|drometrizole trisiloxane|ethylhexyl triazone|methylene bis-benzotriazolyl tetramethylbutylphenol|terephthalylidene dicamphor sulfonic acid|ethylhexyl salicylate|octisalate|ethylhexyl methoxycinnamate|octinoxate|polysilicone-15|homosalate|乙基己基三嗪酮|二乙氨羥苯甲醯基苯甲酸己酯|亞甲基雙苯並三唑基四甲基丁基酚|對苯二亞甲基二樟腦磺酸|水楊酸乙基己酯|甲氧基肉桂酸乙基己酯|聚矽氧烷-15|胡莫柳酯|雙-乙基己氧苯酚甲氧苯基三嗪;紫外線防護配方;紫外線吸收濾劑，用於防曬配方以降低特定波段紫外線穿透；防曬能力須以完整成品測試與標示為準。
cetyl ethylhexanoate|diisostearyl malate|ethylhexyl stearate|ethylhexyl palmitate|hydrogenated polyisobutene|octyldodecanol|caprylic/capric triglyceride|棕櫚酸乙基己酯|氫化聚異丁烯|辛基十二醇|辛酸/癸酸三酸甘油酯;潤膚柔嫩、滑順延展;油性潤膚原料，增加滑順感、改善延展性，降低乾燥粗糙的觸感。
cetyl peg/ppg-10/1 dimethicone|peg-10 dimethicone|sorbeth-30 tetraoleate|polysorbate 20|聚山梨醇酯-20;乳化分散;協助油、水或矽油成分混合及均勻分散，改善沖洗或乳化質地。
cyclohexasiloxane;滑順延展、溶劑載體;揮發性矽氧烷，協助產品均勻推開並提供較輕盈的使用感。
sodium dna|hydrolyzed dna;用途待核對;DNA 相關原料可見於保養配方，但此名稱不足以確認修護作用；不能推論能修復人體 DNA 或促進細胞再生。
diphenyl dimethicone|trimethylsiloxyphenyl dimethicone;滑順延展、光澤修飾;矽油類原料，可改善延展、柔滑感及妝品光澤表現。
zinc pca;調理油脂;PCA 鋅常用於油脂調理及清爽型保養配方，成品效果依濃度與配方而異。
polysilicone-11;滑順延展、質地調整;矽膠彈性體，改善觸感及配方質地，常呈現柔焦、滑順的使用感。
potassium laureth phosphate|coco-betaine|coco-glucoside|potassium cocoyl glycinate|sodium cocoyl isethionate|potassium cocoyl glutamate|sodium methyl cocoyl taurate|椰油基甜菜鹼|椰油基葡糖苷|椰油醯甘胺酸鉀|椰油醯羥乙磺酸鈉|椰油醯麩胺酸鉀|甲基椰油醯基牛磺酸鈉;起泡清潔;界面活性劑，協助將油脂、髒污分散並沖洗；泡沫、清潔力及刺激性取決於完整配方。
sh-oligopeptide-1;用途待核對;此胜肽原料可見於保養配方，尚需核對來源、有效濃度與成品資料；不可直接推論細胞再生或醫療效果。
alpha-arbutin|α-熊果素;提亮膚色;α-熊果素常用於改善暗沉及膚色不均外觀的配方，實際表現受濃度與配方影響。
beta-glucan|beta glucan|β-葡聚醣;保濕補水、舒緩鎮靜;多醣類保濕原料，可幫助維持表面水分，亦常用於舒緩型配方。
trimethylsiloxysilicate|三甲基矽氧基矽酸酯;成膜附著、持妝配方;成膜樹脂，協助彩妝附著、提升妝膜耐受性；實際持妝仍看整體配方。
acetyl hexapeptide-8|bakuchiol|copper tripeptide-1|乙醯六胜肽-8|補骨脂酚|銅三胜肽-1;細紋保養研究;常見於熟齡與彈潤保養配方，具有細紋外觀相關研究；實證強度、濃度及配方有所差異。
sodium acetylated hyaluronate|hydrolyzed hyaluronic acid|sodium hyaluronate crosspolymer|sodium hyaluronate|hyaluronic acid|乙醯化玻尿酸鈉|水解玻尿酸|玻尿酸鈉交聯聚合物|玻尿酸鈉|玻尿酸;保濕補水、表面鎖水;玻尿酸及其衍生物可結合水分，於肌膚表面提供保濕；分子量及配方影響使用感。
acetyl glucosamine|乙醯葡糖胺;保濕補水、提亮研究;胺基糖衍生物，常見於保濕配方，也有改善膚色不均外觀的研究。
butyrospermum parkii (shea) butter|butyrospermum parkii butter|helianthus annuus (sunflower) seed oil|helianthus annuus seed oil|glycine soja (soybean) oil|camellia japonica seed oil|argania spinosa kernel oil|oenothera biennis oil|corylus avellana (hazelnut) seed oil|olea europaea (olive) fruit oil|olea europaea fruit oil|macadamia seed oil|limnanthes alba (meadowfoam) seed oil|oryza sativa bran oil|carthamus tinctorius seed oil|mango seed butter|simmondsia chinensis (jojoba) seed oil|simmondsia chinensis seed oil|vitis vinifera (grape) seed oil|vitis vinifera seed oil|squalane|shea butter|乳木果脂|向日葵籽油|大豆油|山茶籽油|山茶花籽油|摩洛哥堅果油|月見草油|榛果籽油|橄欖果油|澳洲堅果籽油|玉米胚芽油|白芒花籽油|石榴籽油|米糠油|紅花籽油|芒果籽脂|荷荷巴籽油|荷荷芭籽油|葡萄籽油|角鯊烷|酪梨油;潤膚柔嫩、表面鎖水;油脂或脂質型潤膚原料，改善肌膚柔滑感並輔助減少表面水分散失；不代表一定能修復屏障或適合所有膚質。
lactobacillus ferment lysate|lactobacillus ferment|bifida ferment filtrate|galactomyces ferment filtrate|rice ferment filtrate (sake)|vitreoscilla ferment|saccharomyces ferment filtrate|aspergillus ferment|乳酸桿菌發酵溶解物|乳酸桿菌發酵物|二裂酵母發酵濾液|半乳糖酵母發酵濾液|米發酵濾液|透明顫菌發酵物|酵母發酵濾液|麴菌發酵物;保濕配方用途;發酵來源原料可見於保濕及肌膚保養配方，但不同菌種、基質與製程差異很大；無法僅憑名稱確認修護、亮白或其他特定功效。
menthyl lactate|乳酸薄荷酯;清涼感;提供使用時的涼感與清新感受；涼感本身不代表消炎或鎮靜效果。
silica|talc|二氧化矽|滑石;吸油粉體、質地調整;粉體可吸附部分表面油脂、改善滑度與霧面觸感，不等同抑制皮脂分泌。
titanium dioxide|zinc oxide|二氧化鈦|氧化鋅;紫外線防護配方、顯色遮蓋;無機粉體，可依產品配方用作紫外線濾劑或遮蓋／色料；單憑成分名稱無法判定本品 SPF 或是否具有防曬功能。
dimethyl isosorbide|二甲基異山梨醇;溶劑載體;協助溶解部分較難溶解的配方原料，非直接保養功效。
panax ginseng root extract|人參根萃取;抗氧化保養、細紋保養研究;人參根萃取常用於抗氧化及熟齡保養，相關研究受萃取方法及活性物質影響。
citrus aurantium bergamia (bergamot) fruit oil|lavandula angustifolia (lavender) oil|lavandula angustifolia oil|mentha arvensis leaf oil|salvia officinalis (sage) oil|佛手柑果油|薰衣草油|野薄荷葉油|鼠尾草油;香氣修飾;芳香植物油，常作香氣原料；不同製程與配方差異大，不宜直接推論保養效益。
ectoin|依克多因;保濕補水、輔助修護;依克多因具有保水相關用途，常見於保濕及乾燥肌膚屏障保養配方。
tranexamic acid|傳明酸;提亮膚色;傳明酸常用於改善暗沉與色素不均外觀的配方；不能只憑成分名稱保證淡斑效果。
petrolatum|凡士林;表面鎖水、潤膚柔嫩;在肌膚表面形成油性保護層，降低水分蒸散，有助維持柔軟度。
ceresin|microcrystalline wax|地蠟|微晶蠟;黏合增稠、質地調整;蠟質結構原料，增加產品稠度、定型並改善膏體穩定性。
glycine max (soybean) seed extract|citrus junos fruit extract|prunus persica fruit extract|caulerpa lentillifera extract|citrus unshiu peel extract|daucus carota sativa (carrot) root extract|aronia melanocarpa fruit extract|rubus fruticosus (blackberry) fruit extract|大豆籽萃取|柚子果萃取|桃果萃取|海葡萄萃取|溫州蜜柑果皮萃取|胡蘿蔔根萃取|黑果腺肋花楸果萃取|黑莓果萃取;抗氧化配方用途;植物或藻類萃取可見於抗氧化型保養配方；無法僅憑名稱確認活性含量、提亮或實際抗氧化效果。
allantoin|尿囊素;舒緩鎮靜、保濕補水、軟化角質、輔助修護;常用於舒緩乾燥不適、維持角質層水分，幫助粗糙角質柔軟，輔助肌膚維持良好狀態；實際作用取決於濃度與配方。
camellia japonica flower water|citrus junos fruit water|prunus persica fruit water|hippophae rhamnoides fruit water|hippophae rhamnoides water|sea water|betula alba juice|birch sap|oryza sativa (rice) seed water|oryza sativa (rice) bran water|oryza sativa bran water|山茶花水|柚子果水|水蜜桃果水|沙棘果水|沙棘水|海水|白樺樹汁|米籽水|米糠水;水相配方用途;植物水、樹汁或海水原料可作水相配方的一部分；僅有成分名稱不能確認其保濕或其他保養實效。
elastin|hydrolyzed collagen|collagen|彈性蛋白|水解膠原蛋白|膠原蛋白;保濕補水、成膜附著;蛋白質類或其水解物可於表面提供保濕與成膜效果；不等同補充真皮膠原或彈性蛋白。
ascorbic acid|vitamin c|抗壞血酸;抗氧化保養、提亮膚色、細紋保養;維生素 C，可作抗氧化成分，在適當濃度及穩定配方下用於暗沉與光老化外觀保養。
phytosphingosine|ceramide ap|ceramide as|ceramide eop|ceramide eos|ceramide ng|ceramide np|ceramide ns|ceramide|cholesterol|sphingolipid|植物鞘氨醇|神經醯胺(類別)|膽固醇|鞘脂;輔助修護、表面鎖水;角質層相關脂質或脂質成分，常用於支持屏障型配方、減少乾燥造成的水分散失；需搭配適當脂質比例與劑型。
cymbopogon citratus extract|mentha aquatica extract|allium cepa (onion) bulb extract|melaleuca alternifolia leaf water|melaleuca alternifolia (tea tree) leaf extract|melaleuca alternifolia leaf extract|solanum tuberosum (potato) pulp extract|檸檬香茅萃取|水薄荷萃取|洋蔥鱗莖萃取|茶樹葉水|茶樹葉萃取|馬鈴薯果肉萃取;用途待核對;此植物來源成分的實際萃取規格與使用濃度未提供；暫無足夠資訊判斷其特定保養功效，須核對原料或成品資料。
chamomilla recutita (matricaria) flower extract|母菊花萃取;舒緩鎮靜;母菊花萃取常用於舒緩乾燥不適的配方；植萃種類、濃度及製程影響使用感。
ci 77491|iron oxides (ci 77491/77492/77499)|iron oxides|ci 77499|氧化鐵紅|氧化鐵色料|氧化鐵|黑色氧化鐵;顯色遮蓋;氧化鐵色料提供紅、黃、黑等色澤，用於調整彩妝顏色與遮蓋表現。
hydrogenated lecithin|phospholipid|氫化卵磷脂|磷脂;乳化分散、潤膚柔嫩、輔助修護;脂質型原料可協助油水分散及改善觸感，亦可用於屏障保養配方。
salicylic acid|水楊酸;去角質、毛孔清潔保養;水楊酸為脂溶性角質調理成分，可幫助移除老廢角質及改善毛孔堵塞的外觀；需依配方濃度與原廠指示使用。
water|水;溶劑載體;配方主要溶劑，溶解水溶性成分及調整產品質地；單獨的水不等同持久保濕。
camellia oleifera leaf extract|camellia sinensis leaf extract|油茶葉萃取|茶葉萃取;抗氧化保養;茶葉類萃取含有多酚等可能具抗氧化作用的物質；活性含量與成品效果因萃取及配方而異。
panthenol|泛醇;保濕補水、舒緩鎮靜、輔助修護;維生素 B5 前驅物，常用於補充角質層水分、舒緩乾燥不適及支持肌膚屏障。
matricaria flower water|anthemis nobilis flower water|洋甘菊花水|羅馬洋甘菊花水;舒緩配方用途、香氣修飾;洋甘菊花水可用於芳香及舒緩型配方；與濃縮萃取物不同，具體效果取決於製程與含量。
trehalose|betaine|hydroxyethyl urea|海藻糖|甜菜鹼|羥乙基尿素;保濕補水、柔嫩肌膚;吸濕型保濕原料，幫助角質層維持水分，減輕乾燥緊繃感。
glycerin|甘油;保濕補水、柔嫩肌膚;吸濕性保濕劑，有助角質層維持水分，改善乾燥造成的粗糙感。
dipotassium glycyrrhizate|甘草酸二鉀;舒緩鎮靜;甘草酸衍生物，常用於舒緩型保養配方、改善乾燥造成的不適感。
tocopheryl acetate|tocopherol|vitamin e|生育酚乙酸酯|生育酚;抗氧化保養、潤膚柔嫩;維生素 E 或其衍生物，常用於抗氧化及潤膚配方；不同形式及濃度影響實際作用。
isododecane|異十二烷;溶劑載體、滑順延展;揮發性溶劑，協助溶解油性原料，讓彩妝更容易推開並減少黏膩感。
sodium guaiazulene sulfonate|guaiazulene|癒創木薁磺酸鈉|癒創木薁;舒緩鎮靜;薁類原料常用於舒緩配方，亦可能有配方著色用途；實際效果取決於濃度及完整配方。
quillaja saponaria bark extract|皂樹皮萃取;起泡清潔;皂樹皮含皂苷，常作天然來源起泡或界面活性原料；不等同抗痘作用。
stearic acid|硬脂酸;乳化分散、黏合增稠;脂肪酸，可協助乳化、增稠或穩定膏體，也用於皂類配方。
oryza sativa extract|oryza sativa (rice) bran extract|oryza sativa bran extract|oryza sativa (rice) extract|稻米萃取|米糠萃取|米萃取;保濕配方用途、抗氧化配方用途;米或米糠萃取可用於保濕與抗氧化型配方；萃取製程、活性物質及含量須再查核。
glutathione|穀胱甘肽;抗氧化保養、提亮研究;穀胱甘肽具有抗氧化相關用途；外用提亮效果有研究，但取決於濃度、穩定性及劑型。
asiaticoside|asiatic acid|madecassoside|madecassic acid|積雪草苷|積雪草酸|羥基積雪草苷|羥基積雪草酸;舒緩鎮靜、輔助修護研究;積雪草相關三萜類成分，有舒緩與輔助肌膚修護的研究及配方應用，不等同已證實特定產品的修護效果。
centella asiatica extract|centella asiatica leaf extract|積雪草萃取|積雪草葉萃取|積雪草;舒緩鎮靜、輔助修護;積雪草萃取常用於舒緩及屏障保養配方；萃取方式與活性成分含量影響實際效果。
centella asiatica leaf water|artemisia argyi leaf water|houttuynia cordata flower/leaf/stem water|積雪草葉水|艾草葉水|魚腥草花/葉/莖水;舒緩配方用途;植物來源水類原料常用於舒緩型配方，但不等同濃縮萃取，實際活性物質與功效待確認。
arginine|精胺酸;保濕補水、酸鹼調整;胺基酸，可作保濕原料，也常用於調整配方酸鹼度。
cellulose gum|tamarindus indica seed gum|纖維素膠|羅望子籽膠;黏合增稠、成膜附著;多醣膠體，可增加配方稠度、改善產品附著及表面成膜感。
polybutene|聚丁烯;黏合增稠、光澤修飾、成膜附著;常用於唇彩，提供黏合、稠度與光澤，協助妝膜形成。
dimethicone|聚二甲基矽氧烷;滑順延展、潤膚柔嫩、表面鎖水;矽油型潤膚與保護原料，減少摩擦、提供滑順感並協助降低水分散失。
sodium heparin|肝素鈉;用途待核對;現有成分名稱不足以確認其美容用途或濃度；不可由此推論抗凝血、消炎或醫療作用。
daucus carota sativa (carrot) seed oil|胡蘿蔔籽油;香氣修飾、用途待核對;胡蘿蔔籽油的用途會因壓榨油或精油等來源而異；需核對原料製程，不能直接認定可保濕、美白或防曬。
adenosine|腺苷;細紋保養;腺苷常見於細紋與彈潤保養配方，有改善細紋外觀的研究；不能據此保證產品效果。
melaleuca alternifolia leaf oil|茶樹葉油;香氣修飾、調理油脂研究;茶樹精油具有香氣，亦有油性肌膚相關配方研究；不能僅憑含有精油認定能改善痘痘。
camellia sinensis leaf water|茶葉水;抗氧化配方用途;茶葉水可用於植萃型配方；其多酚含量與濃縮萃取不同，抗氧化作用須再確認。
niacinamide|菸鹼醯胺|煙醯胺;保濕補水、輔助修護、提亮膚色、調理油脂、細紋保養;維生素 B3 衍生物，常用於維持肌膚屏障、改善暗沉與膚色不均的外觀；適當濃度下也有油脂及細紋相關研究。
glucosyl hesperidin|葡糖基橙皮苷;抗氧化配方用途、提亮研究;橙皮苷衍生物常用於抗氧化型配方；具體提亮表現及有效濃度須再核對。
gluconolactone|葡糖酸內酯|葡萄糖酸內酯;去角質、保濕補水;多羥基酸（PHA），在適當配方中可協助角質更新，同時具吸濕性；不能只憑名稱判斷去角質強度。
zinc gluconate|葡萄糖酸鋅;調理油脂研究;鋅鹽可見於油性肌膚保養配方；單憑名稱無法確認本品具體控油效果。
aloe barbadensis leaf extract|蘆薈葉萃取;保濕補水、舒緩鎮靜;蘆薈葉萃取常見於水潤、舒緩型配方，實際效果依萃取物種類、濃度和配方而異。
honey extract|蜂蜜萃取;保濕補水;蜂蜜萃取常見於保濕柔嫩型配方，原料組成因萃取工藝而異。
astaxanthin|蝦紅素;抗氧化保養、顯色遮蓋;類胡蘿蔔素，具有抗氧化相關研究，也可賦予配方色澤；實際肌膚效益仍取決於成品。
snail secretion filtrate|snail mucin|蝸牛分泌物濾液;保濕補水、成膜附著;蝸牛分泌物濾液常用於保濕配方，提供水潤、滑順及表面成膜感；組成依來源與製程不同。
alcohol denat.|denatured alcohol|變性酒精;溶劑載體、清爽揮發;協助溶解原料與快速乾燥，提供較清爽的感受；不代表能調節皮脂。
capryloyl salicylic acid|辛醯水楊酸;去角質、毛孔清潔保養;水楊酸衍生物 LHA，常用於調理老廢角質及粗糙觸感，作用依濃度、酸鹼度及配方而異。
gold|金;光澤修飾、顯色遮蓋;可用於配方的外觀與光澤裝飾；未能據此確認具體抗老或修護功效。
tremella fuciformis polysaccharide|銀耳多醣;保濕補水、成膜附著;銀耳多醣類可於表面結合水分並形成保濕膜，改善使用時的水潤感。
ferulic acid|阿魏酸;抗氧化保養;阿魏酸常用於抗氧化配方，也可與其他抗氧化成分搭配；效果取決於配方穩定性。
mica|雲母;光澤修飾、顯色遮蓋;片狀礦物粉體有助光線反射及妝效修飾，常用於珠光或柔焦配方。
fragrance|parfum|香料|香精;香氣修飾;用於提供或調整產品香氣，不是主要保養功效；應依完整成分與自身耐受度選擇。
houttuynia cordata extract|魚腥草萃取|魚腥草;舒緩鎮靜;魚腥草萃取常見於舒緩保養配方；不同萃取方式與活性成分含量差異大，不能推定成品效果。
retinol|retinal|retinyl palmitate|視黃醇|視黃醛|視黃醇棕櫚酸酯;維生素 A 類、細紋保養;維生素 A 類成分常用於紋理與細紋外觀保養，各形式效力不同；須依原廠使用指示。
glycolic acid|lactic acid|mandelic acid|甘醇酸|乳酸|杏仁酸;去角質;果酸類原料在適當濃度及酸鹼度下可協助老廢角質脫落；請依原廠指示。
`.trim().split("\n");

const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const profiles = new Map<string, IngredientProfile>();

for (const row of entries) {
  const [names, tags, description] = row.split(";");

  const profile = {
    tags: tags.split("、"),
    description
  };

  for (const name of names.split("|")) {
    profiles.set(normalize(name), profile);
  }
}

export function ingredientProfile(
  name: string
): IngredientProfile {

  const normalized = normalize(name);

  const direct = profiles.get(normalized);

  if (direct) {
    return direct;
  }

  const split = name.lastIndexOf("（");

  if (split > 0 && name.endsWith("）")) {

    const found = profiles.get(
      normalize(name.slice(split + 1, -1))
    );

    if (found) {
      return found;
    }
  }

  const bilingual = normalized.match(
    /^([\u3400-\u9fff].*?)\s*\((.+)\)$/
  );

  if (bilingual) {

    const found = profiles.get(bilingual[2]);

    if (found) {
      return found;
    }
  }

  return {
    tags: ["用途待核對"],
    description:
      "尚未建立此成分的用途資料，不推測特定功效。"
  };
}
