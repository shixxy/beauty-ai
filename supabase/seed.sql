-- 12 demo catalogue records. These are illustrative mock values, not live retail quotes.
insert into public.products (brand,name,country,category,price_twd,original_price,volume_ml,ingredients,tags,description)
values
($$ANUA$$,$$Heartleaf 77% Soothing Toner$$,$$韓國$$,$$化妝水$$,459,$$₩18,000$$,250,array[$$魚腥草萃取$$,$$甘油$$,$$甜菜鹼$$],array[$$舒緩$$,$$保濕$$,$$敏感肌$$],$$以魚腥草萃取為特色，主打日常保濕與舒緩肌膚。$$),
($$COSRX$$,$$Advanced Snail 96 Mucin Essence$$,$$韓國$$,$$精華液$$,529,$$₩21,000$$,100,array[$$蝸牛分泌物濾液$$,$$玻尿酸鈉$$,$$泛醇$$],array[$$保濕$$,$$修護$$,$$乾燥肌$$],$$以蝸牛分泌物濾液為特色，主打保濕及潤澤保養。$$),
($$SKIN1004$$,$$Madagascar Centella Ampoule$$,$$韓國$$,$$精華液$$,399,$$₩16,000$$,55,array[$$積雪草萃取$$,$$甘油$$,$$丁二醇$$],array[$$舒緩$$,$$保濕$$,$$敏感肌$$],$$以積雪草萃取為主要特色，著重日常舒緩保養。$$),
($$Beauty of Joseon$$,$$Glow Deep Serum: Rice + Alpha-Arbutin$$,$$韓國$$,$$精華液$$,429,$$₩17,000$$,30,array[$$米糠水$$,$$α-熊果素$$,$$甘油$$],array[$$提亮$$,$$膚色保養$$,$$暗沉肌$$],$$結合米糠水與α-熊果素，主打膚色與光澤保養。$$),
($$CeraVe$$,$$Moisturizing Cream$$,$$美國$$,$$乳霜$$,599,$$US$18.99$$,340,array[$$神經醯胺$$,$$玻尿酸$$,$$甘油$$],array[$$保濕$$,$$修護$$,$$乾燥肌$$],$$含神經醯胺與玻尿酸，主打日常保濕及肌膚屏障保養。$$),
($$The Ordinary$$,$$Niacinamide 10% + Zinc 1%$$,$$加拿大$$,$$精華液$$,299,$$US$6.00$$,30,array[$$菸鹼醯胺$$,$$鋅 PCA$$,$$甘油$$],array[$$油性肌$$,$$毛孔保養$$,$$膚色保養$$],$$含菸鹼醯胺與鋅 PCA，主打油脂及膚況管理。$$),
($$Torriden$$,$$DIVE-IN Low Molecular Hyaluronic Acid Serum$$,$$韓國$$,$$精華液$$,489,$$₩19,000$$,50,array[$$多重玻尿酸$$,$$泛醇$$,$$尿囊素$$],array[$$保濕$$,$$乾燥肌$$],$$以多重玻尿酸為特色，提供日常補水保養。$$),
($$Round Lab$$,$$1025 Dokdo Cleanser$$,$$韓國$$,$$潔面$$,299,$$₩12,000$$,150,array[$$甘油$$,$$海水礦物質$$,$$胺基酸界面活性劑$$],array[$$清潔$$,$$保濕$$,$$日常保養$$],$$日常潔面產品，清潔後膚感依個人膚質而異。$$),
($$Laneige$$,$$Water Bank Blue Hyaluronic Cream$$,$$韓國$$,$$乳霜$$,1090,$$₩43,000$$,50,array[$$玻尿酸$$,$$角鯊烷$$,$$甘油$$],array[$$保濕$$,$$乾燥肌$$],$$以玻尿酸保濕配方為特色，提供滋潤型保養。$$),
($$La Roche-Posay$$,$$Cicaplast Baume B5+$$,$$法國$$,$$乳霜$$,520,$$€14.90$$,40,array[$$泛醇$$,$$乳木果油$$,$$積雪草苷$$],array[$$修護$$,$$保濕$$,$$乾燥肌$$],$$含泛醇等保養成分，主打滋潤及肌膚屏障保養。$$),
($$Paula's Choice$$,$$Skin Perfecting 2% BHA Liquid$$,$$美國$$,$$化妝水$$,1090,$$US$35.00$$,118,array[$$水楊酸$$,$$綠茶萃取$$,$$丁二醇$$],array[$$角質調理$$,$$油性肌$$,$$毛孔保養$$],$$含水楊酸的角質調理產品，使用頻率應依標示及個人耐受度調整。$$),
($$Isntree$$,$$Hyaluronic Acid Watery Sun Gel$$,$$韓國$$,$$防曬$$,429,$$₩17,000$$,50,array[$$化學性紫外線過濾劑$$,$$玻尿酸$$,$$菸鹼醯胺$$],array[$$防曬$$,$$保濕$$,$$日常保養$$],$$日常防曬產品，實際防護力與使用方式請以包裝標示為準。$$)
on conflict do nothing;
