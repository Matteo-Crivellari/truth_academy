begin;
insert into academy.courses values
('basi-vendita','Le basi della vendita','Dall’accoglienza alla proposta. Quattro lezioni per affrontare una trattativa con metodo e sicurezza.',1,true),
('telefonia','Telefonia e offerte','Prodotti e offerte per orientarsi nel mondo della telefonia.',2,false),
('attivazione','Sistemi e procedure di attivazione','Le procedure operative dalla richiesta all’attivazione.',3,false),
('formazione-verum','Formazione VERUM','Il percorso formativo dedicato alle attività in VERUM.',4,false),
('store-manager','Store Manager','Organizzazione e accompagnamento del team di punto vendita.',5,false),
('area-manager','Area Manager','Coordinamento della rete e affiancamento dei responsabili.',6,false);

insert into academy.lessons values
('video-00','basi-vendita',0,'Benvenuti in Truth Academy','Come affrontare il percorso e usare i quiz per fissare ciò che impari.','Una buona trattativa inizia con l’ascolto. In questo percorso osserverai l’accoglienza, la raccolta delle esigenze, la proposta e la chiusura. Dopo ogni lezione, prova ad applicare un passaggio in negozio e completa il quiz di verifica.',2),
('video-01','basi-vendita',1,'Il primo approccio','Accogliere il cliente e capire perché è entrato in negozio.','Apri con «Come posso aiutarla?». Ascolta la prima risposta, poi chiedi come usa il prodotto, quali aspetti contano di più e quanto intende spendere. Riassumi quello che hai capito prima di passare alla proposta.',4),
('video-02','basi-vendita',2,'Partire bene non basta','Trasformare le informazioni raccolte in una proposta coerente.','Il cliente ha indicato un budget di 350 €. Presentare subito un modello da 529 € significa ignorare un vincolo già espresso. Parti da una soluzione coerente con il budget e spiega i vantaggi in relazione alle esigenze. Prima di proporre una spesa diversa, chiarisci con il cliente se il budget è flessibile.',4),
('video-03','basi-vendita',3,'La trattativa completa','Collegare accoglienza, analisi, proposta, obiezioni e chiusura.','Accogli, raccogli le esigenze, riepiloga e presenta una soluzione motivata. Quando emerge un’obiezione, riconoscila e fai una domanda per chiarirla. Chiudi concordando il prossimo passo con il cliente, anche quando decide di pensarci.',5);

insert into academy.media (lesson_id,kind,label,url,demo)
select id,'video','Video dimostrativo','/demo-academy.webm',true from academy.lessons;

insert into academy.quizzes (lesson_id,pass_percent)
select id, 75 from academy.lessons;

insert into academy.questions values
('q00a','video-00',1,'Che cosa viene prima della proposta?'),
('q00b','video-00',2,'A che cosa serve il quiz a fine lezione?'),
('q01a','video-01',1,'Con quale domanda apri la conversazione?'),
('q01b','video-01',2,'Che cosa fai prima di proporre una soluzione?'),
('q02a','video-02',1,'Con un budget di 350 €, quale proposta presenti per prima?'),
('q02b','video-02',2,'Come gestisci un’opzione utile ma sopra il budget?'),
('q03a','video-03',1,'Come reagisci a un’obiezione del cliente?'),
('q03b','video-03',2,'Come chiudi se il cliente vuole pensarci?');

insert into academy.options values
('00a1','q00a',1,'Ascoltare e capire le esigenze'),('00a2','q00a',2,'Mostrare la promozione del giorno'),
('00b1','q00b',1,'Scegliere il prodotto da proporre'),('00b2','q00b',2,'Verificare ciò che ho capito'),
('01a1','q01a',1,'Ha già visto la nostra offerta?'),('01a2','q01a',2,'Come posso aiutarla?'),
('01b1','q01b',1,'Riepilogo le esigenze e il budget'),('01b2','q01b',2,'Scelgo subito il prodotto più venduto'),
('02a1','q02a',1,'Il modello da 529 €'),('02a2','q02a',2,'Una soluzione coerente con il budget'),
('02b1','q02b',1,'Chiarisco con il cliente se il budget è flessibile'),('02b2','q02b',2,'Presento direttamente l’opzione più cara'),
('03a1','q03a',1,'Proseguo con la presentazione'),('03a2','q03a',2,'La riconosco e faccio una domanda per capirla'),
('03b1','q03b',1,'Concordo un prossimo passo, se il cliente lo desidera'),('03b2','q03b',2,'Insisto sulla decisione immediata');

insert into academy.correct_options values
('q00a','00a1'),('q00b','00b2'),('q01a','01a2'),('q01b','01b1'),
('q02a','02a2'),('q02b','02b1'),('q03a','03a2'),('q03b','03b1');
commit;
