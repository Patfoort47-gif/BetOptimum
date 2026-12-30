# Phase 4 de PronoSafe

Base GitHub main `345ce98` après BET-481 et BET-482. Tickets YouTrack BET-483, BET-484 et BET-485 affectés à Victor.patfoort3. Travaux locaux, sans publication, collecte fournisseur, intervention sur les comptes ni modification des archives. Les tickets restent ouverts jusqu’à fusion.

## BET-483 | Profil avant modification

La mesure ponctuelle de phase 3 (37/100, LCP 5,884 s, blocage 4,815 s, CLS 0,053) ne constitue pas une médiane. Le profil suivant précède les changements.

- Sur le premier accueil préparé, Lighthouse compte 84 scripts, cinq feuilles de style, deux polices et une requête Fetch. Le JSON de 1 868 740 octets représente 58 % du transfert local. Le chargeur mutualise déjà les lectures simultanées et revalide le fichier. Les offres détaillées sont séparées par date. Le calendrier alimente aussi recherche, semaine, favoris et tickets. Un découpage supplémentaire demanderait de garantir une génération cohérente sur tous ces parcours.
- Le HTML généré pèse 131 741 octets, app.js 251 634, le catalogue des stades 81 096 et la police Inter 48 446, en comptant les en-têtes locaux. Les polices sont locales et préchargées. Les images des stades ont déjà dimensions, décodage asynchrone et chargement différé. Le visuel mobile de remplacement représente 20 328 octets dans la série alternée. Les logos ESPN à zéro octet dans Chromium ne permettent pas d’estimer leur coût réel.
- Le consentement d’audience est le texte identifié comme LCP. Les choix publicitaires et de mesure restent indépendants. Profil vierge sans accord, donc pas de mesure du coût après acceptation. Aucun masquage de bannière ou de contenu. Les scripts tiers et le réseau externe restent une limite des résultats locaux.
- Pour components.css (257 890 octets transférés), Lighthouse signale 227 192 octets inutilisés au premier écran. Cette couverture ne vérifie ni les tiroirs ni les comptes ni les autres largeurs. Suppression de règles non justifiée. Le premier profil attribue 1 808 ms aux styles et à la géométrie et 1 738 ms à l’exécution des scripts, dont 1 509 ms attribuées à app.js.
- Trace CPU Chromium à 360 × 800, trois cartes, 6 138 nœuds, 252 écouteurs, 17 mises en page et 43 recalculs de style. Parmi les échantillons inclusifs, 530 passent par analyseMatch, 507 par cooperative, 370 par syncScrollers et 255 par renderMatches. Ces piles se recouvrent. La lecture des dimensions peut forcer le calcul du style. Les lectures sont déjà regroupées avant les écritures. Ce relevé ne prouve aucune fuite d’écouteurs.
- Le calendrier compte 77 rencontres. Le seuil précédent de plus de 100 matchs laissait même une journée très riche en marchés sur le thread principal. Les listes avec intertitres étaient analysées dans un template puis une seconde fois via innerHTML. Le navigateur recréait aussi la barre de dates lors des rendus identiques.

### Corrections et limites de portée

Le worker existant prend le relais dès trois rencontres non mémorisées ou une affiche d’au moins 50 clés de cotes. Ces seuils sont des choix techniques expérimentaux. Le repli sans worker rend la main entre rencontres. Le cache du modèle et la revalidation des cotes sont conservés. Les graphiques du bilan intégré sont importés une seule fois à l’ouverture, avec nouvelle tentative possible après échec. La liste réutilise le fragment déjà analysé et la barre de dates conserve ses boutons si les jours et le filtre sont identiques. Une classe statique remplace les recherches de la barre supérieure dans les sélecteurs globaux à spécificité égale.

Le service worker reste réseau d’abord avec repli hors ligne et exclut /data/. Le cache du calendrier reste indépendant. Le contrôle de version, le refus des lots plus anciens, les seuils de 26 h pour le calendrier, 90 minutes pour les scores et moins de 48 h pour une cote restent en place. L’heure de récupération ne remplace jamais l’heure fournisseur.

### Production et local

Sur https://pronosafe.fr/ avec Accept-Encoding br, gzip, les trois GET publics ont reçu HTTP 200 et Content-Encoding gzip, Vary Accept-Encoding. Corps transférés de 244 405 octets pour data/fixtures.json, 69 759 pour app.js et 48 214 pour styles/components.css. Le proxy indique envoy. Observation de la livraison publique du domaine Pages, sans accès direct au serveur d’origine ni garantie de révision identique. Aucun score Lighthouse de production n’est déduit de ces tailles.

### Protocole et résultats Lighthouse

Lighthouse CLI 13.9.1, Chromium 154 sans interface, émulation mobile par défaut, latence simulée 150 ms, débit 1 638,4 kbit/s et ralentissement CPU ×4. Profil neuf à chaque navigation. Serveur Python non compressé, même adresse 127.0.0.1:4182, mêmes données, service worker et scripts du site conservés. Depuis chaque révision préparer _site, démarrer `python3 -m http.server 4182 --bind 127.0.0.1 -d _site` et exécuter `lighthouse http://127.0.0.1:4182/ --chrome-flags="--headless --no-sandbox" --output=json --output-path=rapport.json --save-assets` avec un nom distinct par mesure. Répéter pour /bilan-des-pronostics/. Réseau externe non garanti. Mesures de navigation, sans simulation d’un compte connecté.

La première série exploratoire avant redémarrage donnait 42/100 sur l’accueil contre 36 avec les tests Node concurrents. Elle n’est pas utilisée pour estimer l’effet des changements. Après redémarrage, la date et les matchs affichés ont changé. Toutes les lignes ci-dessous sont de la même journée, le 30 décembre 2026 selon l’horloge du poste. Pas de tests Node concurrents pendant ces navigations. La charge de la machine partagée peut néanmoins varier.

- Base et essai A alternés cinq fois. A préchargeait app.js. Le blocage médian baisse mais le LCP passe de 4,512 à 6,632 s. Ce préchargement est retiré.
- Essai B dans les mêmes conditions après A. La priorité de la requête de consentement est élevée. La préparation Pages enlève les retraits en début de ligne des quatre grandes feuilles CSS, en conservant les fichiers avec continuation de ligne. components.css passe de 257 701 à 234 987 octets hors en-têtes. Sur le premier essai, le passage de l’avertissement de péremption aux cartes déplace le guide situé après les matchs (0,158 sur un CLS de 0,174).
- Essai C sur l’accueil, cinq nouvelles mesures après réservation de la hauteur des deux cartes de chargement sur mobile et ajout de la provenance temporelle des aperçus. Les dates absentes restent signalées. Le CLS de 0,174 se reproduit une fois. La règle préexistante de style.css ciblant les listes non vides sans carte d’aperçu avait une spécificité supérieure et ramenait la hauteur minimale à zéro. Un essai Chromium distinct sur cinq profils par état donnait un aperçu médian à 950 ms contre 1 057 ms en base mais des cartes complètes à 1 517 ms contre 1 353 ms.
- Version retenue D, priorité corrigée pour la réservation temporaire et lancement de l’analyse en parallèle du premier affichage de l’aperçu, une fois la journée choisie. Le repli sans worker conserve l’attente du premier affichage. Le CLS reste alors entre 0,016 et 0,017 sur les cinq essais. Les cartes complètes arrivent encore à 1 056 ms contre 848 ms en médiane sur Chromium.
- Essai E, démarrage de la requête du calendrier avant la fin des imports de app.js. La réponse est consommée une seule fois dans la limite de huit secondes, avec le chargeur existant, ses validations et sa revalidation réseau. Le premier aperçu passe de 628 à 477 ms et les cartes enrichies de 957 à 988 ms sur cinq paires Chromium. Mais le LCP médian atteint 5,878 s avec un extrême à 18,472 s où Lighthouse n’identifie pas le nœud. Cet essai reste comptabilisé.
- Essai F, préchargement du petit script de consentement et exécution en fin de page avant les modules de l’accueil. Les variables restent isolées dans une fonction stricte. Les conditions de consentement, le texte et les actions sont identiques. Le bilan autonome n’utilise ni la feuille de thème de l’application ni app.js. Il conserve son chargement du consentement par module. Les essais C, D et E ne changeaient pas ses ressources. Deux LCP de plus de 18 s sur cinq en F et un en E motivent le retrait de ces deux variantes. Cette association ne suffit pas à imputer la cause de ces extrêmes à un script. La livraison conserve le consentement par module et la lecture du calendrier par app.js. Aucun résultat n’est écarté de ces séries. A11y désigne l’accessibilité, BP les bonnes pratiques et SI le Speed Index. Temps et octets arrondis après calcul des médianes.

| Page | Version | Essai | Perf. | A11y | BP | SEO | FCP ms | LCP ms | TBT ms | CLS | SI ms | Octets |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Accueil | Base | 1 | 43 | 100 | 96 | 100 | 3909 | 5872 | 1470 | 0.017 | 3909 | 3188494 |
| Accueil | Base | 2 | 42 | 100 | 96 | 100 | 3915 | 5887 | 1776 | 0.016 | 3915 | 3187918 |
| Accueil | Base | 3 | 49 | 100 | 96 | 100 | 3908 | 4508 | 1458 | 0.016 | 3908 | 3187918 |
| Accueil | Base | 4 | 48 | 100 | 96 | 100 | 3912 | 4512 | 1865 | 0.016 | 3912 | 3187918 |
| Accueil | Base | 5 | 49 | 100 | 96 | 100 | 3905 | 4505 | 1580 | 0.017 | 3905 | 3187918 |
| Accueil | Base | **Médiane** | 48 | 100 | 96 | 100 | 3909 | 4512 | 1580 | 0.016 | 3909 | 3187918 |
| Accueil | Essai A | 1 | 46 | 100 | 96 | 100 | 3908 | 6794 | 999 | 0.016 | 3908 | 3174959 |
| Accueil | Essai A | 2 | 44 | 100 | 96 | 100 | 3908 | 6184 | 1221 | 0.016 | 3908 | 3174959 |
| Accueil | Essai A | 3 | 44 | 100 | 96 | 100 | 3906 | 6632 | 1228 | 0.016 | 3906 | 3174959 |
| Accueil | Essai A | 4 | 45 | 100 | 96 | 100 | 3910 | 6188 | 1121 | 0.016 | 3910 | 3174959 |
| Accueil | Essai A | 5 | 43 | 100 | 96 | 100 | 3906 | 8291 | 1127 | 0.016 | 3906 | 3174959 |
| Accueil | Essai A | **Médiane** | 44 | 100 | 96 | 100 | 3908 | 6632 | 1127 | 0.016 | 3908 | 3174959 |
| Accueil | Essai B | 1 | 38 | 100 | 96 | 100 | 3760 | 5881 | 1239 | 0.174 | 3760 | 3138423 |
| Accueil | Essai B | 2 | 56 | 100 | 96 | 100 | 3757 | 3757 | 1194 | 0.016 | 3757 | 3138423 |
| Accueil | Essai B | 3 | 50 | 100 | 96 | 100 | 3756 | 4356 | 1526 | 0.016 | 3756 | 3138423 |
| Accueil | Essai B | 4 | 45 | 100 | 96 | 100 | 3756 | 5716 | 1455 | 0.016 | 3756 | 3138423 |
| Accueil | Essai B | 5 | 54 | 100 | 96 | 100 | 3756 | 4356 | 1053 | 0.016 | 3756 | 3138423 |
| Accueil | Essai B | **Médiane** | 50 | 100 | 96 | 100 | 3756 | 4356 | 1239 | 0.016 | 3756 | 3138423 |
| Accueil | Essai C | 1 | 59 | 100 | 96 | 100 | 3757 | 4357 | 683 | 0.016 | 3757 | 3139260 |
| Accueil | Essai C | 2 | 48 | 100 | 96 | 100 | 3758 | 4358 | 866 | 0.174 | 3758 | 3139260 |
| Accueil | Essai C | 3 | 54 | 100 | 96 | 100 | 3758 | 4358 | 1038 | 0.017 | 3758 | 3139260 |
| Accueil | Essai C | 4 | 49 | 100 | 96 | 100 | 3753 | 6010 | 896 | 0.016 | 3753 | 3139260 |
| Accueil | Essai C | 5 | 60 | 100 | 96 | 100 | 3758 | 4358 | 631 | 0.016 | 3758 | 3139836 |
| Accueil | Essai C | **Médiane** | 54 | 100 | 96 | 100 | 3758 | 4358 | 866 | 0.016 | 3758 | 3139260 |
| Accueil | Retenue D | 1 | 56 | 100 | 96 | 100 | 3759 | 5723 | 583 | 0.016 | 3759 | 3139515 |
| Accueil | Retenue D | 2 | 58 | 100 | 96 | 100 | 3758 | 4358 | 757 | 0.016 | 3758 | 3139515 |
| Accueil | Retenue D | 3 | 53 | 100 | 96 | 100 | 3754 | 4354 | 1085 | 0.016 | 3754 | 3139322 |
| Accueil | Retenue D | 4 | 57 | 100 | 96 | 100 | 3756 | 4356 | 819 | 0.016 | 3756 | 3139515 |
| Accueil | Retenue D | 5 | 48 | 100 | 96 | 100 | 3759 | 5722 | 1066 | 0.016 | 3759 | 3139515 |
| Accueil | Retenue D | **Médiane** | 56 | 100 | 96 | 100 | 3758 | 4358 | 819 | 0.016 | 3758 | 3139515 |
| Accueil | Essai E | 1 | 56 | 100 | 96 | 100 | 3760 | 4360 | 900 | 0.016 | 3760 | 3140873 |
| Accueil | Essai E | 2 | 44 | 100 | 96 | 100 | 3756 | 18472 | 966 | 0.053 | 3756 | 3140873 |
| Accueil | Essai E | 3 | 48 | 100 | 96 | 100 | 3758 | 6028 | 929 | 0.053 | 3758 | 3141449 |
| Accueil | Essai E | 4 | 56 | 100 | 96 | 100 | 3757 | 4357 | 871 | 0.016 | 3757 | 3141449 |
| Accueil | Essai E | 5 | 49 | 100 | 96 | 100 | 3759 | 5878 | 894 | 0.016 | 3759 | 3140873 |
| Accueil | Essai E | **Médiane** | 49 | 100 | 96 | 100 | 3758 | 5878 | 900 | 0.016 | 3758 | 3140873 |
| Accueil | Essai F | 1 | 39 | 100 | 96 | 100 | 3762 | 18491 | 1865 | 0.016 | 3792 | 3141158 |
| Accueil | Essai F | 2 | 42 | 100 | 96 | 100 | 3756 | 18459 | 1157 | 0.053 | 3756 | 3141158 |
| Accueil | Essai F | 3 | 52 | 100 | 96 | 100 | 3913 | 3913 | 1583 | 0.016 | 3913 | 3141158 |
| Accueil | Essai F | 4 | 50 | 100 | 96 | 100 | 3910 | 4510 | 1274 | 0.016 | 3910 | 3141158 |
| Accueil | Essai F | 5 | 63 | 100 | 96 | 100 | 3908 | 3908 | 642 | 0.016 | 3908 | 3141158 |
| Accueil | Essai F | **Médiane** | 50 | 100 | 96 | 100 | 3908 | 4510 | 1274 | 0.016 | 3908 | 3141158 |
| Bilan | Base | 1 | 88 | 100 | 100 | 100 | 3048 | 3048 | 0 | 0.000 | 3048 | 455946 |
| Bilan | Base | 2 | 89 | 100 | 100 | 100 | 3003 | 3003 | 0 | 0.000 | 3003 | 455946 |
| Bilan | Base | 3 | 88 | 100 | 100 | 100 | 3064 | 3064 | 0 | 0.000 | 3064 | 455946 |
| Bilan | Base | 4 | 88 | 100 | 100 | 100 | 3053 | 3053 | 2 | 0.000 | 3053 | 455946 |
| Bilan | Base | 5 | 87 | 100 | 100 | 100 | 3154 | 3154 | 0 | 0.000 | 3154 | 455946 |
| Bilan | Base | **Médiane** | 88 | 100 | 100 | 100 | 3053 | 3053 | 0 | 0.000 | 3053 | 455946 |
| Bilan | Essai A | 1 | 89 | 100 | 100 | 100 | 3006 | 3006 | 0 | 0.000 | 3006 | 455946 |
| Bilan | Essai A | 2 | 89 | 100 | 100 | 100 | 3009 | 3009 | 0 | 0.000 | 3009 | 455946 |
| Bilan | Essai A | 3 | 88 | 100 | 100 | 100 | 3053 | 3053 | 0 | 0.000 | 3053 | 455946 |
| Bilan | Essai A | 4 | 84 | 100 | 100 | 100 | 3231 | 3231 | 176 | 0.000 | 3231 | 455946 |
| Bilan | Essai A | 5 | 89 | 100 | 100 | 100 | 3006 | 3006 | 0 | 0.000 | 3006 | 455946 |
| Bilan | Essai A | **Médiane** | 89 | 100 | 100 | 100 | 3009 | 3009 | 0 | 0.000 | 3009 | 455946 |
| Bilan | Retenue | 1 | 86 | 100 | 100 | 100 | 3177 | 3177 | 126 | 0.000 | 3177 | 425016 |
| Bilan | Retenue | 2 | 90 | 100 | 100 | 100 | 2937 | 2937 | 15 | 0.000 | 2937 | 425016 |
| Bilan | Retenue | 3 | 87 | 100 | 100 | 100 | 3120 | 3120 | 66 | 0.000 | 3120 | 425016 |
| Bilan | Retenue | 4 | 88 | 100 | 100 | 100 | 3051 | 3051 | 0 | 0.000 | 3051 | 425016 |
| Bilan | Retenue | 5 | 88 | 100 | 100 | 100 | 3051 | 3051 | 0 | 0.000 | 3051 | 425016 |
| Bilan | Retenue | **Médiane** | 88 | 100 | 100 | 100 | 3051 | 3051 | 15 | 0.000 | 3051 | 425016 |
| Bilan | Essai F | 1 | 89 | 100 | 100 | 100 | 2940 | 2940 | 35 | 0.000 | 2940 | 425311 |
| Bilan | Essai F | 2 | 90 | 100 | 100 | 100 | 2905 | 2905 | 0 | 0.000 | 2905 | 425311 |
| Bilan | Essai F | 3 | 88 | 100 | 100 | 100 | 3045 | 3045 | 0 | 0.000 | 3045 | 425311 |
| Bilan | Essai F | 4 | 89 | 100 | 100 | 100 | 3007 | 3007 | 0 | 0.000 | 3007 | 425311 |
| Bilan | Essai F | 5 | 88 | 100 | 100 | 100 | 3045 | 3045 | 0 | 0.000 | 3045 | 425311 |
| Bilan | Essai F | **Médiane** | 89 | 100 | 100 | 100 | 3007 | 3007 | 0 | 0.000 | 3007 | 425311 |

Sur l’accueil, le score médian passe de 48 à 56, le LCP de 4,512 à 4,358 s et le TBT de 1 580 à 819 ms (environ 48 % de réduction). CLS médian de 0,016 dans les deux cas. Les objectifs de 90, 2,5 s et 200 ms ne sont pas atteints. Les écarts entre essais sont importants. Ces résultats ne prouvent pas que chaque correction contribue individuellement au gain.

Sur cinq paires supplémentaires de contextes Chromium vierges à 360 × 800, sans ralentissement artificiel, un observateur de mutations relève la première carte d’aperçu à 613,3 ms en base contre 627,5 ms après, puis la première carte enrichie à 848,1 contre 1 055,6 ms. Ces temps de présence dans le DOM ne mesurent pas la peinture. Une requête de calendrier par navigation dans les traces Lighthouse de la version retenue. Sept cartes à chaque fois et aucune exception JavaScript observée. Sur la première paire, passage à #bilan-pronos et vérification des graphiques intégrés. Les cartes enrichies arrivent 207,5 ms plus tard en médiane. Le faible effectif et la variabilité ne permettent ni de garantir l’absence de retard ni d’établir une régression systématique.

Les mesures locales ne suffisent pas à certifier les objectifs en production. La taille des ressources bloquantes, l’application des styles sur le DOM et la livraison du calendrier complet restent des coûts importants. Le bilan conserve une performance médiane de 88, un LCP de 3,051 s et un blocage de 15 ms. Les résultats d’accessibilité et de SEO sont préservés sur ces deux navigations, sans garantie pour tous les écrans ou technologies d’assistance.


## BET-484 | Calibration hors production

Exécuter `node scripts/research/calibration.mjs` depuis la racine. Le programme lit l’archive, vérifie les identifiants, les probabilités et le règlement, sans importer ni réentraîner le modèle en service. Les 422 valeurs sont les probabilités enregistrées pour les sélections finales. Les marchés non publiés, les matchs écartés et les probabilités absentes ne sont pas imputés.

Sur 38 journées, 318 succès sur 422 pour 81,26 % annoncés et 75,36 % observés. Brier 0,193718 (IC 95 % de 0,169244 à 0,219428), log loss 0,597037 (0,531938 à 0,667152). Bootstrap par journée, 2 000 tirages à graine fixe dans l’audit. Les observations partagent des équipes, des compétitions et des dates. Le nombre de journées renseigne sur cette dépendance sans fournir une taille effective exacte.

| Probabilité | n | Prévu (%) | Observé (%) |
|---|---:|---:|---:|
| 30 à moins de 40 % | 1 | 39,5 | 100,0 |
| 50 à moins de 60 % | 8 | 54,6 | 37,5 |
| 60 à moins de 70 % | 11 | 64,7 | 63,6 |
| 70 à moins de 80 % | 145 | 76,2 | 78,6 |
| 80 à moins de 90 % | 217 | 84,4 | 76,0 |
| 90 à 100 % | 40 | 93,49 | 70,0 |

Sur 22 journées, les sélections sous 4,5 et 5,5 buts représentent respectivement 18 et 12 des 40 cas et cinq échecs chacune. Elles concentrent donc 10 des 12 erreurs. Seules neuf lignes de la tranche ont un vecteur 1N2. La dernière tranche donne 28 succès au lieu de 37,4 attendus, soit un écart de 23,49 points. Wilson à 95 % pour la fréquence observée donne 54,57 à 81,93 %, sous hypothèse d’indépendance. La fréquence annoncée dépasse cette borne, ce qui motive une surveillance prospective. L’examen de plusieurs sous-groupes après observation, leur dépendance et le choix préférentiel des événements probables empêchent une conclusion causale.

- Moins de 4,5 buts, 90 cas à 85,9 % contre 75,6 %. Moins de 5,5 buts, 30 cas à 87,9 % contre 70 %. Plus de 1,5 but, 88 cas à 83,2 % contre 78,4 %. Les tranches mélangent des marchés très différents.
- Ligue des champions, 34 cas à 82,4 % contre 64,7 %. Conference League, 43 à 84,3 % contre 69,8 %. Premier League, 69 à 82,5 % contre 82,6 %. Les tableaux exhaustifs figurent dans les sorties competition et market. Aucun ajustement par compétition.
- Domicile avec ou sans nul, 33 cas sur 19 jours à 79,85 % contre 78,79 %. Extérieur avec ou sans nul, 13 sur 11 jours à 77,93 % contre 61,54 %. Les victoires sèches seules comptent huit et deux observations. Les 376 autres paris ne sont pas attribués à un camp.
- Novembre, 187 cas sur 17 journées à 81,55 % contre 75,40 %. Décembre, 235 sur 21 à 81,03 % contre 75,32 %. La proximité des écarts sur deux mois ne démontre pas une stabilité saisonnière. Les 99 clés divergentes donnent 72,73 % de succès contre 76,16 % pour les 323 concordantes.

### Comparaison chronologique exploratoire

Seules 161 lignes ont une révision après le match et une dernière écriture de règlement simultanée. Pour cette exploration, la capture horodatée suffit, sans présumer une preuve de mise en ligne. Apprentissage sur les 10 résultats disponibles avant le 11 décembre 2026 à 0 h UTC (deux journées). Validation sur les 22 captures à partir de cette borne réglées avant le 19 décembre à 0 h UTC (deux journées). Test sur les 11 captures suivantes à partir du 19 (trois journées). Les 118 observations franchissant une borne sont écartées. Les dates ont été choisies à partir de la disponibilité des enregistrements. Les agrégats historiques étaient déjà connus en phase 3. Ce test rétrospectif n’est donc pas un test prospectif aveugle.

Aucun réajustement après apprentissage. Fréquence historique constante de 60 %, régression logistique sur logit(p) avec pénalité L2 unitaire sur la pente, régression isotone par fusion des blocs adjacents avec égalités groupées et palier supérieur. Logarithme naturel avec plancher 10⁻¹⁵. ECE désigne la moyenne pondérée des écarts absolus entre prévision et fréquence dans dix tranches fixes. Plus petit est meilleur pour les trois mesures.

| Méthode | Brier validation | Log loss | ECE | Brier test | Log loss | ECE |
|---|---:|---:|---:|---:|---:|---:|
| Publiée | 0,18697 | 0,61865 | 0,23544 | 0,17576 | 0,59631 | 0,14118 |
| Historique | 0,19636 | 0,58455 | 0,21818 | 0,19636 | 0,58455 | 0,21818 |
| Logistique | 0,21899 | 0,63157 | 0,25508 | 0,21070 | 0,61556 | 0,33029 |
| Isotone | 0,30682 | 6,62635 | 0,43182 | 0,31818 | 6,65786 | 0,45455 |

Les paliers extrêmes de l’isotone pénalisent fortement les erreurs sur ce petit apprentissage. La fréquence historique et la prévision publiée changent d’ordre selon la métrique. Les intervalles par journée seraient très instables sur deux ou trois jours. Aucun choix de modèle, de paramètre ou de seuil métier et aucune conclusion économique.

## BET-485 | Audit et conservation des preuves

Exécuter `node scripts/audit-forecast-history.mjs`, puis `node scripts/audit-forecast-history.mjs --quality-only` pour les identifiants par anomalie. Un chemin JSON peut être fourni. Les journaux sont lus à la racine du dépôt. Les catégories se recouvrent.

- Sur 841 lignes, 57 sont en attente. Les 362 réglées sans preuve n’ont ni capturedAt ni kickoff ni suivi. Le chemin historique de règlement peut enregistrer une sélection au vu du résultat et predictionProvenance ne copie que les champs disponibles. La présence d’un résultat ne prouve aucune heure de création. La cause exacte de chaque omission ancienne n’est pas récupérable.
- Parmi les 422 captures antérieures au coup d’envoi enregistré, 352 n’ont pas de vecteur 1N2. Le code de rapprochement peut recevoir un résultat sans instantané moderne. Seuls les journaux modernes confirmés alimentent la table des probabilités publiées. Ainsi 714 lignes au total n’ont pas ce vecteur. Aucune valeur n’est recréée.
- Les 99 anomalies parmi les 422 sont toutes des clés différentes. Le suivi conserve la première clé observée, alors que le règlement historique prend la sélection finale. Cette différence de logique explique le mécanisme possible, sans preuve de la séquence de changements de chaque ancien match. Le calcul de clôture exclut déjà ces comparaisons. Les 70 lignes réglées disposant d’un reçu concordent sur la clé.
- Les 623 lignes sans preuve suffisante de date de résultat ne sont pas utilisables pour un apprentissage chronologique strict. Le contrôle renforcé croise journal, chaîne d’empreintes, capture, reçu avant les échéances connues, sélection, cote, probabilités, suivi et règlement. Les lignes en double sont toutes écartées du sous-ensemble vérifié. Le rapport détaillé reste disponible même quand une incohérence ferait échouer le calcul des scores.
- Le journal conserve l’identifiant, les entrées, la version, les heures, les offres individuelles et le vecteur complet. Les nouvelles captures y fixent aussi les sources disponibles, la date la plus ancienne des prix de la sélection et le nombre d’opérateurs distincts selon la règle partagée. Les deux workflows transmettent au rapprochement la preuve de publication liée à l’empreinte. Une divergence avec le choix figé interrompt la création de la ligne. La clé suivie reste identifiable même en cas d’écart, sans attribuer les prix d’un autre marché au choix publié.
- Le statut, le score, la révision fournisseur et les valeurs avant et après correction restent dans le registre existant. Les révisions ne déclenchent aucun nouveau paiement. Le reçu Pages est une borne supérieure sur la publication, sans garantie du véritable instant de coup d’envoi ni preuve indépendante de chaque source ancienne. Les horodatages des historiques d’équipes et des offres des nouveaux instantanés sont contrôlés à la capture.

Sur les 70 dossiers réglés vérifiés, le Brier binaire vaut 0,145146 et la log loss 0,490168, pour 81,13 % annoncés et 84,29 % observés. Ce sous-groupe de sept journées est plus récent et sélectionné. Les scores ne sont pas directement comparables à ceux des 422 cas. Le Brier multiclasse 1N2 vaut 0,633309 et la log loss 1,054336. Les intervalles par journée incluent la référence uniforme (voir phase 3).

### Évaluation prospective

La commande suivante illustre trois bornes UTC à arrêter avant de voir les résultats. Elle lit uniquement les archives et les journaux locaux. La première borne exclut les captures antérieures à la période de recherche. Les deux autres séparent apprentissage, validation et test. Ne pas déplacer les bornes selon les scores.

```sh
node scripts/research/prospective.mjs 2027-01-01T00:00:00Z 2027-04-01T00:00:00Z 2027-06-01T00:00:00Z
```

Le programme exclut les lignes sans preuve vérifiée et indique insufficient si une fenêtre manque ou si l’apprentissage ne couvre pas les deux résultats. Une sortie chiffrée ne suffit pas à valider la puissance statistique. Conserver les révisions Git aux dates de coupure, comparer les méthodes sur le même ensemble, suivre les exclusions et les erreurs par journée et par marché. Les dates proposées ne déclenchent aucune tâche planifiée.


## Fichiers et vérifications

- BET-483 modifie app.js, index.html, styles/design-system.css, src/model/analysis-loader.js, src/core/data-freshness.js, tests/data-freshness.test.js, scripts/prepare-pages.mjs, tests/opportunity.test.js et tests/pages-artifact.test.js.
- BET-484 ajoute scripts/research/calibration.mjs et tests/calibration-research.test.js.
- BET-485 modifie scripts/prediction-audit.mjs, scripts/historical-settlement.mjs, scripts/update-fixtures.mjs, scripts/update-results.mjs, scripts/audit-forecast-history.mjs et tests/prediction-audit.test.js, et ajoute scripts/forecast-quality.mjs.
- L’intégration ajoute scripts/research/prospective.mjs et la synthèse docs/PHASE_4.md.

Validation locale sous Node 20 sur la branche intégrée BET-483-484-485-phase4. Les essais initiaux dans le bac à sable ne permettaient pas de vérifier correctement la sortie du sous-processus de prediction-evaluation. Le décompte ci-dessous utilise la suite complète sous Node 20 avec sous-processus opérationnels.

| Commande | Résultat |
|---|---|
| `npm test` | 630 réussis, dont les 623 existants et sept ajouts. Aucun échec, aucune omission |
| `npm run format:check` | Conforme |
| `node scripts/prepare-pages.mjs` | 106 modules |
| `node scripts/check-links.mjs` | 99 documents |
| `node scripts/check-migrations.mjs` | 66 migrations, versions et empreintes conformes |
| `node scripts/audit-pages.mjs` | Aucune erreur, seul /404.html hors navigation |
| `node scripts/audit-forecast-history.mjs` | 841 lignes, 422 chronologiquement admissibles selon la définition de phase 3, 70 vérifiées |
| `node scripts/audit-forecast-history.mjs --quality-only` | Liste des anomalies par identifiant |
| `node scripts/research/calibration.mjs` | Comparaison reproduite |
| `node scripts/research/prospective.mjs` avec les trois bornes indiquées | Données insuffisantes, aucun entraînement |

Les rapports locaux JSON restent dans work/ hors Git. La préparation finale retrouve les tailles des ressources locales des navigations de référence retenues. Les tests ne couvrent pas de déploiement, de synchronisation réelle Supabase, de collecte distante ni de téléphone physique. Aucune migration modifiée.

## Décisions du propriétaire

1. Examiner les écarts aux objectifs mobiles avant toute mise en ligne. Une mesure sur téléphone avec consentement volontaire et réseau représentatif reste nécessaire. Un éventuel fractionnement des offres et du calendrier devra préserver le mode hors ligne, l’identité de génération et les parcours sur plusieurs jours.
2. Préenregistrer la fenêtre prospective, les marchés primaires et la précision souhaitée. Garder les modèles expérimentaux hors production. Ne réexaminer une variante qu’après comparaison sur des journées nouvelles, y compris les segments à forte probabilité.
3. Décider du traitement des dossiers sans reçu et des reports ambigus dans les indicateurs publics. Le rapport distingue les niveaux de preuve sans changer les règles d’affichage ou de paiement. Toute publication reste soumise à autorisation.

## Contrôle avant publication

Intégration sur main `07bc07d` avec BET-473 et les mises à jour automatiques, sans modifier les données du dépôt. Les 631 tests passent sous Node 20. Formatage, préparation Pages, liens, migrations, audit Pages, alias et stades vérifiés. Sur cette révision, l’audit de l’historique compte 844 entrées et 73 résultats avec preuve vérifiée. Les tableaux précédents restent ceux de la base initiale afin de préserver les conditions de comparaison. Le contrôle avant publication ne constitue pas une nouvelle campagne Lighthouse.
