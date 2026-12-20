// Liste de 4 096 mots français courants (a-z, 4 à 8 lettres, sans accent) pour
// les phrases secrètes : chaque mot apporte exactement 12 bits d'entropie.
//
// Source : liste de fréquence « commonWords » de @zxcvbn-ts/language-fr (MIT),
// filtrée (prénoms, noms de famille et termes grossiers ou violents retirés) puis
// tronquée aux 4 096 mots les plus fréquents. Embarquée dans le code : aucune
// ressource distante, fonctionne hors connexion.

const RAW = `
vous pour dans suis plus avec bien nous fait tout faire mais sais elle veux comme sont quoi peux
vais votre dire rien avez cette pourquoi chose aussi voir avoir jamais quand merci peut comment
tous autre temps alors accord deux vraiment toujours encore dois avait quelque fais notre besoin
aller faut monde trop avais allez vrai parler crois avant doit leur femme homme veut sera pense
chez mieux beaucoup fille vois autres avons jour depuis soit prendre choses ouais argent soir
parce toute moment savoir donc peur seul voulais cela aider nuit aurais famille moins salut
partir travail passe voulez fils viens entre reste pris trouver sait sommes serait seule jours
enfants savez venir pourrait appelle part tard aurait chance quel trois pouvez connais voiture
sens assez gars vite parle ensemble passer toutes heure importe coup sortir quelques petite
contre vient entendu rester devrais pendant demain hommes fini tant amis question chercher
demande faites monsieur genre aide partie laisser revoir sous mois histoire pensais pouvoir
quelle devrait mettre vont yeux cause hein attends police endroit savais perdu enfant venu
affaire main heures corps premier suite leurs mourir train devant type dont aura regarde puis
matin pourrais compte aimerais loin demander dirait minutes manger vers droit vivre parti
possible chaque nouvelle compris jouer aucun prends voulait prie croire devez appeler combien
super femmes filles affaires elles aucune laisse chef arriver attendez mains meilleur sois envie
semaine hier instant parents abord souviens tomber attendre dernier plein serai allons dehors
dessus penses plan terre peine semble propos choix faute rentrer voici retour entrer lieu
changer fera ceux prison regarder ferai prend autant cours essaie presque rendre penser tiens
celui regardez ainsi route voit essayer plaisir entendre facile suffit venez adore propre
croyais amie sauver sujet film tour peuvent heureux allait perdre minute garder cinq aimes
service payer voulu mlle devons visage quatre devoir parles faisait montrer voudrais photo avis
devenir doute pire pouvais verre dites appris veulent calme esprit malade serais commence
cherche attend dollars chien voyez boire sorte moyen musique venue simple bizarre haut enfin
dormir madame fous revenir entends docteur retard vaut sort partout face gagner trucs seconde
souvent erreur secret message manque devait groupe rapport pensez occupe occuper livre acheter
prix aviez semaines ferais reviens effet pouvait voix ceci battre ferme force devriez ordre
bonsoir bout carte joue puisse suppose millions agent voyage utiliser ailleurs appel avaient
mots tirer accident agit disparu faim seras aurai finir seront cheveux fond cher avocat paix
pouvons ignore mauvaise cool petits devenu risque libre bateau heureuse pars devais rentre
doivent suivre photos fasse habitude tenir pourra ligne avion rappelle promis york parfois
disent mission froid croyez auras vraie soin savait liste ensuite crime disais honneur table
ferait autour soleil envoyer porter sorti sors mets quitter chaud pieds rend camp lettre marcher
plait triste avenir poste pauvre lire oublier prenez jolie surprise preuve forme folle pareil
visite sortie classe tombe poser content offre serez disait aimer vouloir ciel relation fallait
balle capable pote oncle ouvrir gueule imagine surtout ordres normal continue jeunes cuisine
victime droite bons attaque jure parlez ecoute signifie choisi flics neuf avance voyons oublie
combat dedans bonnes existe sympa change montre sinon coupable cacher bouge sentir monter aurez
gamin secondes tort voie voler dirai honte emmener envoie faisais tient coucher soeur rire
blague vendre public connu viennent amoureux dossier peuple servir hors aille sent prochain
laquelle devient humain dame tueur preuves milieu pleine exemple flic nulle peau fiche prise
position livres savent dingue auriez sauf ouvert signe trou secours ennuis fric menti coups
adresse jeter enfer bruit base centre espoir promets vaisseau tire revenu ramener souvenir
obtenir client marier contact diable envers verra restez irai niveau projet joli vent certains
club douleur entrez excuser arrivera fleurs mecs pourriez mise croit vide proche discuter
occasion asseoir revient excuse solution aimais grands choisir venus enceinte faudra clients
approche derniers seuls aimez repas quartier accepter horrible journal rendu ennemi copine
terrible mien dirais contrat rapide avions destin justice terrain altesse village ouvre assurer
banque tenez chacun conduire sept radio fier plupart magasin danse ridicule contente charge
longue zone monstre soient park pourtant respect patient bonheur glace remettre parole futur
match laissez retourne humains lune prouver offrir bill arrivent machine vacances retrouve
nature pleurer refuse propres toucher pression vies danser petites veuillez assis urgence code
sortez maladie espace trouves couple anglais bande sauter essaye excuses tourne faits huit sache
tourner rappeler jambes portable oeil faite chanter camion restes failli parie sourire kang
soldats nouveaux frais courage attraper remercie cour aies ancien environ alcool tante enlever
ayez faible pose arranger monte chat aimait papier taille dure dents hasard entier suspect
points afin victimes selon pourras parmi aiment unique agir utilise permis vouliez savons noms
test cartes viendra films copain suivi mienne raisons paie cible image amuser rends piste
pourrai frapper crise bouger langue course lors partis regard palais secrets aise lequel ecoutez
okay moindre fermer londres couleur souhaite mentir venait types utile reposer nick faisons
inutile souci courir lien animaux dise exact compter puisque joie appelles lorsque odeur pensent
faudrait forces magie nombre signal comptes taxi double doigts raconter chiens lait voudrait
lever membres parlait quitte action papiers recevoir article auraient produit couper danny
pensait date apporter jambe silence gentille proches concerne valeur attendu menace chasse
lettres prendra toit meurt soldat infos arbre partez morceau appareil devrions xiao viande
officier discours amener balles costume pluie semblant ouvrez tribunal certaine cache regrette
faveur poids devenue pleure perds ministre grandi ressens pourrez bleu mens assure noire coffre
falloir surpris folie partager miss accepte marrant retraite disant malin nord vitesse agents
comprend voitures vendu ennemis grandes jeux parfaite entendez beaux imaginer voulons colonel
parlais plage crains perd dormi champ examen fuir joindre serons dommage servi habite milliers
appelait amusant poche direct pouvoirs mode passage univers mesdames demandes senti talent
ventre oubliez supplie humaine jake patients plans chevaux moments moyens nettoyer labo apporte
dors mensonge ouverte gosses young interdit survivre style doigt trouvera meurs droits perte
will titre source offert cent signer mark parc manquer nombreux commis dira frappe dort promesse
belles oreilles raconte risques animal conduit queue verras billets feras regardes vieil nerveux
lancer battu joues retirer paroles stop genoux attaquer trouvez bobby acte saviez mesure appels
terme emploi innocent superbe traces salon ouah explique passera souffrir soupe ancienne haute
larmes ignorais appelez viki cancer services perdue chances familles commande oiseau entend
parlent sommeil immeuble trace aveugle erreurs ombre fesses bague tente tenu yoon note dossiers
notes dirige douche neige vrais bref joon suit sport inquiet mince amies virer humeur choc
commun policier bougez lieux auront voleur exploser souffle vote quels tienne semblait file
essayez soutien racontes ravi miracle premiers mandat assassin blesser deviens objet jang images
veste usine site divorce actions sombre pantalon traiter normale annonce disons respirer quelles
avancer cherchez craint mine criminel obtenu distance enfuir fuite revenue tenue laisses dong
finit logique suivant tableau pousser couche kate cellule cherches profiter incident chemise
scott physique choi sonne demandez lunettes blessure chaleur jerry donnerai version pilote
enfance prendrai prennent journaux seraient souris samedi souvenez soucis taire jeff chocolat
jeong chante laver larry luke courses rues star adulte inviter venger pauvres europe artiste
adorable lourd pete puce dieux riches crier vente verrai efforts virus abri vendredi trompe
oiseaux cabinet endroits geste devra maisons hiver casser moteur esprits oreille cadeaux vole
atteint parlant chaise vivante gorge final boutique souffre voient concours mener curieux chair
concert passait prof donnes vision repos voisins dessous aurons herbe murs rare fonds chicago
caisse aventure arbres finie crimes station ayant tien magique minuit attente restera origine
plainte essence ment opinion somme ours pistolet city essayais calmer cesse foyer second fausse
reculez gare paye mettez gaffe jaloux corde gamins fumer verrez horreur nuits midi liquide
projets apprend traite fiston celles manques ennuie vivent remonter salaire voyais ouest
incendie permet filer seriez carter refaire cloche absence navire acteur aient chine parlons
avocats anciens rapports tromper haine amuse tenter conseils uniforme clark agence messages
street rythme foule chute poitrine garage peinture angeles royaume sucre produits croient adieu
tests nourrir aidera attirer porc complet profond sentais propose fromage feront masque arrives
rompu aimerait joueur estomac front morceaux piscine susan soigner couloir reconnu chinois jette
annoncer urgent chut panique pareille irait passent science rempli rumeurs limite phil donnez
rater surface deviner sentez avantage venais lapin soif ferez pratique fasses trouvent remonte
allo chuck couvrir lundi cents fruits charmant portait demi parties shin objets parlera terres
admettre sers remis feriez inconnu fallu retenir effort poison touchez internet gardez liaison
rick naturel malheur voyant choisis chou parte crie russe veille studio objectif avouer digne
vivants limites chansons hais affreux yeon potes passion disiez tirez piano tasse soins pouviez
lutte descends prenne donnera team domaine tapis devoirs saches respecte sauce voyait briser
japon moque attitude livrer gloire alerte howard restent blancs jeunesse aigoo terminer soudain
dean monstres troupes miroir visiter monnaie passes remplir parking sacs ceinture montez trahi
respire roule afrique refuser chiffres valise miel bloc invite whisky injuste jesse parlerai
hank poissons forcer chouette alliez finira changera clan nation engager aides dames pattes
forts ajouter king maggie pizza semblez maximum ivre expert copie noirs sommet partage parfum
audience stade adultes actes croyait sortira vivait signes prouve diriger verres juger tribu
etre chaude critique meurent chasser bagages vend secteur yeong ravie rentres mexique lady
supporte chambres viendrai tape gang josh dispute essaies partons hauteur copains figure froide
effets jouez sortes moto singe tension annuler couleurs saurais finale jaune conduis disque
dette clinique port arrivait placard rayon allaient iras patiente saute menteur vegas texas
empereur causer malades info cage voudra publique rouges conduite soutenir serpent repose boit
rentrez plaque machines offerts convient taule alarme suivante sortis sensible bruce absurde
souffert jugement huile pointe essai sandwich nerveuse mignonne moral rang ferons ailes marchera
tours alliance oppa revenez actrice lord rencard jouait cris profil quant bouffe tenait avoue
repartir ignorer cuisiner poule essayait devras bleue renvoyer flotte foot solide lignes rumeur
amen moche analyse nana finis adjoint exercice prenait rejoint repris appart pierres sortent
retire donnent examiner pourrons irais taux capitale bonbons black furieux vampire attrape robot
passez assise tunnel rats temple vieilles descend exprimer liens coucou devrez instinct manges
fans biens seok joueurs durer apprends camarade remise libres enfui panne nager hyun correct
taper restait travaux termine semblent envoyez ressenti conclu termes ross culture rompre
voyager revenus section business devenus trafic bagarre renforts poil helen emporter doug adorer
assister perdus aimerai chanceux bains espion trouvait poudre album voleurs couler golf stress
cole wayne empire chats russie indice kilos cirque puisses chaos total interne efficace pommes
mettent cabine langage plaindre auteur miens laissera boston connue places produire soirs
charger grandir citoyens survie prier voudras revienne trahison humour dessin greg marshall
beurre mourra accueil rage harvey serment bizarres football charme balance mobile hyung fauteuil
embrasse esclave gamine race pure rond cooper pensiez frigo jalouse etait gordon connait molly
urgences jamie guide patience jolies vingt plats deviez diras minable ennuyeux fouiller prises
chefs escalier valait hitler soucie chers durs sexuelle fichu gagnant cercle boss foie vague
vends angle feux soyons entendue blagues russes changent pervers parker option west sain italie
aurions phrase examens berlin imagines complexe pourri commerce donna royale courte pile tireur
vaincre etat rigole miami habiller jeudi poubelle immense bottes suspects gants besoins vampires
cruel voies enterrer sexuel cellules issue effacer totale savaient villes hyeon vraies cassette
trompes coach tendre fonction mardi brave scandale bleus chic officiel renoncer sachant telles
sally gentils esclaves tournage portrait nerfs pardonne promener informer indique alibi pensons
excitant tendance groupes edward doutes trouvais frankie fermez timide gratuit trous rappelez
amant nuages anges seules fume traverse beth floride manager pourront yeah phase contient
craindre katie lampe voudrez venons tokyo brise passant dettes simples stylo pari micro complice
visages dose vive couru rejoins tuyau acteurs luxe plais creuser devaient otage risquer cons
couvre religion japonais rouler magazine davis ordure talents cran major espagne nate cendres
diamants baisse excusez qing original arracher budget ailles chagrin subir abattre voter bateaux
lecture toast articles reprend menaces punir proposer batterie sujets perdez abattu ranger
salade couches champs bagnole noix brad coule baisser feuilles seong cliente sociale oeuvre
otages accent rendez cousine pilules principe vierge signaler insiste caution inde mesures
suffira tester avancez admire douter exige rires moderne devine roses jungle aaron vides puits
descendu autopsie rigoles solitude vivez morale ordures probable filmer punition pouls euros
jess partirai coma quart maudit partant sung duke faibles vues manquait royal retenu rarement
vomir jouent ongles adorent chffffff ambiance pensant derek arrange poches suivez sortait
symbole grant stable connor poing moyenne votes martha candidat subi habits guitare revanche
laissent chasseur deuil plantes tarder dessert todd resterai resto fruit rapporte bong espagnol
discute that jouets conflit cravate your colline audition dises combats tueurs ling avocate sien
rupture voyou oblige aiderai dollar lincoln barney enverrai document agissait outils poumons
rentrons junior saurai quittes aimable saut accuser nouilles attaques keith centrale contacts
pipi sentait endormi attire monica restant cercueil mangez sauvages tonnes eaux servent donnait
souvient revolver quinn tenais impact oeufs ming pomme irez mondiale fausses bible remarque
positif tels show confier existent cabane paierai acier connerie meure italien casque routes
faisiez secte rate russell pleut tatouage veuve ouverts prenons panneau mettra cadre tombent
juifs direz actuelle casey passerai motif trompez profonde division ressent recule mordu
croirait chatte oublies baek waouh white canada rendra buter divine spencer essayons caches
maths piquer tendu fragile texte tiendra stark serrer verte miles yuan mason dennis arts serveur
accuse vendeur veiller remet observer crainte mickey imaginez moscou options atelier divorcer
mentez usage bouffer indiens indices prudente valises enseigne allumer puni longues dent pension
flammes endormir estime racheter clown comptez veuille cieux remets marches casino rendent
couronne ricky souhait national idole saigne cervelle capables placer feng boucle mamie vagues
leader arrivais essaient etes toby whoa enfermer color tombes explose house oignons civils posez
sydney doutais agis aile local saisir charges viennes organise avaler boules sauras motel
mercredi arrivez laissant island artistes connus shen pompiers jusque green shane partira fleuve
rendue record minimum louer bracelet sembles ellen saluer blake harris revu accorder balade
menottes essayant ruth douceur parliez travis sagesse sociaux automne assiette portent illusion
boite homicide ouai sienne fiches profite routine trouble statue jouais organes domicile clay
fichiers profit visites came fiers contenu prenais mangent disputer avertir sources central
sieste plairait inconnue fournir sortant puissent jersey penny francs tumeur soucier recette
rares mettrai douze passais familier feuille dormais auquel ayons buvez longs cuir asile
disaient facture vain statut tiennent cordes dealer choisit tigre reverra moon chant irons
ramasser ford devrai loups relever fabrique soeurs revue draps linge aidez gibbs meubles trahir
holly balancer portant fatigue partent cuire enfuie surnom pareils passons concept curieuse
batman implique ordonne tissu riley comptais inverse dessins sentent sammy badge phoebe poils
suivent cesser refait ticket accorde genou baseball emporte cachette voisine verrons grotte
brooklyn costumes bureaux ventes bazar poursuit relais atterri voyages trouille accompli brille
basket pouce poker pirates assaut intense confirme massacre factures vaux regret aiderait hwang
walt furent civil peindre citoyen diamant bailey serveuse portail santa muscles occupera
atterrir quittez bonnie absent earl rebelles occupes archives ruiner portez pleures plafond
jumeaux disques discret pistes aiguille ouvriers postes regrets garantie coincer ralph alpha
tragique meme oses pirate horloge fiable saurait plaie choisie manquent montant capturer finisse
fixe norman montres fringues lane lent allant vivons appuyer reprends fermes fillette pleins
tandis vedette jing juges accro tordu puissiez vaudrait docteurs locale lutter montrent festival
chariot venaient longueur refuge haricots verdict parier pneus insectes tube pipe mitchell relax
formule normaux rois murphy sachiez recevez ronnie pertes bruits vider peint yong inutiles
culotte love saisi future chapitre touches ying brigade battus frites complot reparti kennedy
coke battent tres diner judy chacune auto moquer ennui allen titres marchait batte courez
octobre cuit vomi stone intime rituel plains steak morgue tiroir soda admets former mitch sure
soon collins sainte anonyme tournoi fonce scanner utilisez foire coller aimons attacher tache
banques ranch fassiez vaincu pompes holmes serions cheville donald suivie netflix social tennis
shawn finn maladies ultime vaches fichier gagnes fameux craig confus dommages allions couples
lave kitty dinde comptent registre attendra acide massage loyal xuan biscuits rentrant dessiner
bouclier amiral mordre hauts tabac chantier mines marchent natalie permets mourant bougies
experts douzaine lawrence nier adorait observe magasins prenant voudriez satan benny parait
times mettait harvard paige chemins savon blue servira planter vodka wons cibles navette hommage
formes colis actuel envoient trajet antenne centaine look sentie engin soie trente guider
inconnus voile quinze valeurs baissez nicky arrivant allume chase peste requin mondes boissons
armure ambition tian servante robes union fang foudre franklin troubles debbie feraient know
habituer valent with chiffre apparu sheldon patronne cheol reculer manoir voila willie taupe
bases escroc ignorez veniez codes galerie jalousie zhao cessez augmente glisser unni contents
dale vaste dentiste inventer existait terreur bang pilotes miracles tactique descente reporter
effrayer shaw noires lourde flash singes assumer remplie camions vietnam kent fusion campus
conclure french demie novembre orage plomb nuage coiffure salue bond ondes magicien fins
internes faillite vivais analyses avenue fabuleux obtient anneau airs nettoie sabre colonne
bosses sperme superman joint craquer laissons graves prudents oreiller wade boutons houston
diront plaques remplace seung rendait ralentir syndicat sonner solaire civile tableaux allonger
seattle blanches balader sexuels voyous arnaque banc bishop mairie engage mail tirs individu
sortons poignet galaxie turner liang machin partes wallace vols circuit comptait admis mafia
angoisse ennuyer barbecue rayons vire serpents espions castle caca mourrai texto grey rendrai
flipper anderson retient renfort gardiens watson hoon jedi chanteur vulgaire harper sobre
insulte espoirs pyjama chantage stars heather exister fouille patty boxe quai scolaire perdant
plonger moteurs tiendrai sorties blesse claque encre jill hurler pendre artifice little mallette
humaines iront menacer ignores visuel saurez chun calmes pilule district affiche ressort
analyser amende surement citron faille parcours sauront parts grille garantis talons battue
laser buffy plaira primaire seth sorcier allure irak hyper miennes rhume combattu bornes
disparue copines enlevez nanas vise amateur contrats licence guise pompe deal piper choper
veines aveux gestion sourit rentrera souper traites duel attentat aimiez franchir saoul fixer
veine soupire retenue troupe investir zones proie cocktail grimper accroche rapides obstacle
morris cochons toile klaus robots graham appuie manny sortirai moutons publier aspect cristal
entrain endormie grossier drew voulions excite mariages mentale levez reed beach meuf donnant
patrie gong poulets autorise kirk humble martiaux canons revois locaux dexter verront botter
fondre essayes gyeong meredith suisse saine tires fassent arrache mises furieuse acceptez croira
veronica rory mineurs bisou zach copies paiera lesquels cachets scotch grippe kyung refuses
timing verts hunter pull navires rende vertu veuilles allah dons jetons installe aimeriez
pouvions divin faciles vapeur empirer paiement chae orbite changes adorais offres burke piges
dallas sucer script ding hope bloquer shopping road barrage lloyd honorer sembler peintre ciao
hyungnim kansas auberge radar dizaines inscrit certes habiter herbes richie adieux doyle sortais
jetez nuire caravane mental interdis utilises solo sachez roues buck essais adopter puzzle
tripes agneau rebelle noona tristes trottoir rideaux commune halte fraude comparer baraque clef
loge facteur partait pierce facebook baby renvoie becky provoque mcgee menteuse brute niveaux
bandes promo langues payez inscrire instable stuart annule balai retiens nage visions directe
caisses lessive graines dingues moques chienne ajoute tiers grandit this viendras reprises
ciseaux pognon jazz jouant devront recours restons danseuse tickets venues toilette harrison
voire charbon appelais homer verrais investi invasion farce boum volent boucles blair trevor
ronde carson austin amber kwon entrent cuba randall valable devrons rancune ruine refusez jolis
paisible fumier matelas garantir adapter cookies enfuis culot arrogant mineur claires pacte
familial raser messe antidote thompson pourrie nounou dwight racontez anglaise paient vivra
utiles bandits douleurs patates insulter confie manquez risquez avery consort folles soutient
rude calculs dorment bingo crane sombres guerres paysage east exposer connie tirent addition
enfuit troy laissait buvons tong brooke explorer supplier missions nobles sunbae soulager outre
cachent fourni perdent raciste mont maudite lits flippant rocky impasse standard comporte
bennett stefan coins tuyaux chinoise suspecte matins troupeau trahis survivor gagnent jupe
durera booth dorothy pige environs dormait richesse ahjussi rasoir inspire pourvu ponts cycle
seol plume indien devions active reverrai lester bars score cousins province promet chips
rigoler plancher imposer griffin cash atroce beverly balcon rangs saisis suspendu tournent refus
capital maux episode transmis couteaux vendue soutiens reese stand serrure jumelles amants
trains coiffeur mangeons remplis soupir winston racines tables maigre perdons mourras revivre
pape instants tremble abeilles bloque escorte geum convenu sook remords signaux pensions lapins
sortiras fichue vanter lisez affecte croiser barnes shanghai xiang surprend moore devinez
emmenez confort disparus tortue draguer pointer atout logement habille chandler plaint broadway
bowling location like chauffer simpson adresser entende endurer causes magiques hockey colonie
foirer stage glenn costaud prit achat vendent repart banane clubs calibre tait exacte fourgon
neuve hunt river matchs saigner gardent buddy teresa brody raide sciences chiottes fermier
collines parvenir ignorait gangs wells offenser intrus kira braquage ouvres ignorent graisse
rein nourrit consiste fuit contenir habituel ravis emballe melle laurel espionne cheon queen
phoenix passager haley ruse tissus cruelle corriger humide soutenu ombres chimique perle extra
unis crises mick gage mourrez canne noces erica traquer armoire masques garer inquiets attache
ados outil pleuvoir perles mouchoir cody suivait soulever profs verser acheteur chaises apprenne
planning refusent stopper tuant paies glaces cachez mouches battait sceau abus mentent hurle
fracture renonce bonus arizona boyd aident amenez devenait entendus vaurien typique rime litres
sites trouvons seau plaise sheng poses barman ivrogne sauveur poules spatial nues oubliais
glisse infini revenait favori xing apportez obliger plaisait siens cigare altitude regards drake
cachait scotty honteux syndrome tucker sheila ouvertes musicale crack gays modifier neal
acceptes arabe plumes insigne comique potter percer nommer marins braves rochers arbitre taches
finiras horizon piloter pearl pleines fuis monroe signez oeuf pleurs orteils comptoir pince
urine actif percy pavillon taureau beckett pourrir danses bougie sherlock viser plombs mettant
gant ring requins coton crayon parfaits mousse vase musicien bouts reggie tabasser saul mignons
coude reconnue repasser respirez enfreint mettons parrain torche sublime souhaits denny perdues
hourra migraine yoga semer briques pompier harceler convoi clyde radios zhen ruines flux volume
signale clairs rendrait dormez banquet freddie clou sente round rejeter hamilton prennes mikey
acquis perruque gestes rassurer ohio synchro milliard marines parano baleine joel nomme cracher
fisher souffler emplois calcul adresses disciple donneur changez girl gangster bilan noter
gotham tonne asie shan hangar bouges servait rappel fantasme courent delta reynolds mercedes
ordi jurer contexte gouttes triple mesurer clean south quoique positive foster sons dawn autel
insister barreaux sachent griffes garderai distrait revoit grise crue touchant elaine gagnera
spock patrons aimaient hudson what have remettra paysans enverra ruban flynn collecte menton
gagnez pneu confiant soigne chiot retrait miettes cloches attentes ward ncis morveux rodney
agressif roulant salir recul pizzas murray clarke onze trait promu creuse aliens grayson reins
boulots suivis torse office latin fiction briller averti morphine vents atlanta hwan immortel
char world denver phillip yens humilier envoler evans sages sourcils effraie peurs voudront
suffire pleurait yacht voeux overdose enfoncer cartel plaintes chimie group impoli absolue
rogers parages montage refais nerf envoies alien obtiens argument tracasse agenda parcouru
donnais silver oublions chad cartons achever einstein adoption approuve robbie perde adores
visible perdra case tenant soumis ironie dragons frangin corrompu baxter range shelby intrigue
gamme gratuite cogner logiciel affreuse toxique consoler bernie gray joseon dixon aborder
insecte ramasse drone prendrez campbell laid jong nuque stewart bonbon baie banlieue nicholas
femelle mythe ellis capsule jaunes larguer habites semestre mourront aimera griller punie osez
efface affirme madrid amateurs croyant vivres crash arrivons nourri horaire reproche caserne
entrant sportif proprio secouer tunnels rampe brady coupure mord haleine classes grandeur
suspense nikki disposer boucler entres navy indic applique paniquer majeur frappes rendus
croyable sonnerie vaccin intimes polly coeurs emballer poster greffe lente amuses eleanor
dynamite potion erik coupes juive artie doubler embarque brutal opposer wall horreurs prononce
opinions franche superbes prendras ralentis dortoir majeure emparer ning tendue burt ballons
bunker dates buvait craignez scoop nocturne froc porteur bouddha saucisse grec tomates wally
papy poussez chul traque capture contacte fourmis insultes myeong hait faveurs anormal fourrure
mama portera ennemie stevie encontre evelyn provient nombres sympas roberts punis malins
occupent dante couverts finances meute gardait tueuse absolu tombera hills bush lions aillent
visiteur partais qian time impose indiquer fumes triomphe effondre gages pois vice partiez
messire slip doive lucifer crache mater down chantent aspirine procurer offerte gwen woody
invente sentiras horaires savions lires muet jouir atteinte admirer poings rentrait exercer
moquez bancaire ouragan douces romans tuteur finirai susie mangeait dirigent luther cyrus teint
mettrait clefs gold frit poussent montrez baigner lueur mule extrait resteras chantait extraire
couvent cuisses soja phrases matty climat
`;

export const WORDLIST_FR: readonly string[] = Object.freeze(RAW.trim().split(/\s+/));
