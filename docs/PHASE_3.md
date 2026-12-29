# Phase 3 de PronoSafe | BET-481 et BET-482

Base GitHub main `ead06b6`, après BET-480. Travaux locaux. Aucun appel de collecte, de règlement distant ou de publication. Les deux tickets YouTrack sont affectés à Victor.patfoort3 et restent ouverts jusqu’à fusion des PR.

## Anomalies reproduites et corrections

| Gravité | Reproduction avant correction | Correction et périmètre |
|---|---|---|
| Élevée | Ancien combiné local, mise 10, cotes 2 et 3, première gagnante et seconde annulée. Le navigateur multipliait par 6 au lieu de 2. Une ligne système contenant une annulation était perdue. | app.js et src/model/model.js utilisent le règlement partagé et la cote 1 pour l’annulation. Le remboursement intégral reste distinct du gain. Aucun recalcul des tickets déjà réglés. |
| Moyenne | 1,50 × 1,41 × 100 donne 211,49999999999997 en binaire. Retour arrondi à 2,11 €. | Compensation de l’erreur flottante au centime dans model.js, retour 2,12 €. Crédit local en centimes. La fonction partagée est aussi utilisée par le planificateur serveur. |
| Élevée pour la méthode | Dans un snapshot expérimental, captured nul vérifiait la comparaison avec un timestamp positif par conversion implicite. | scripts/evaluate-prediction-model.mjs exige deux nombres finis avant la comparaison stricte. Régression dans tests/prediction-evaluation.test.js. |
| Moyenne | Une cote de score exact restait disponible dans l’analyse mémorisée après marketValidUntil si le contrôle général était désactivé. L’invité et le suivi de clôture ignoraient aussi l’heure injectée. | model.js revérifie la validité du prix étendu. src/ticket/guest-wallet.js et src/history/closing-odds.js transmettent la même heure. Le contrôle final de mise existait déjà. |
| Moyenne | Offre nulle parmi neuf opérateurs et une répétition, ou ligne de système nulle dans le stockage. La lecture pouvait lever une exception. | src/model/quote-policy.js ignore l’offre absente. guest-wallet.js écarte le ticket mal formé au chargement sans invalider les autres. |
| Élevée | Deux horaires pour le même identifiant passaient la validation. Le premier résultat de recherche pouvait alors dépendre de l’ordre du flux. | BET-482, src/core/calendar-status.js rejette le lot ambigu avant application. tests/calendar-status.test.js accepte un déplacement unique, y compris au-delà de minuit. |

## Probabilités et résultats

Les moyennes de buts doivent être finies et dans ]0, 10]. Une analyse indisponible ne doit pas fournir de sélection. Dans src/model/prediction-model.js, la récurrence de Poisson part de exp(−λ), multiplie par λ/k et s’arrête après le mode sous 10⁻¹⁵ ou à 40. La grille des deux équipes est normalisée. Correction Dixon-Coles, rapprochement vers 1,45 et 1,15 et pondération du consensus valent zéro par défaut. Le consensus normalise les inverses des trois cotes réelles sous contrôle de marge. Un prix implicite seul ne suffit pas à rendre une sélection jouable.

Les cellules gagnantes sont additionnées selon scoreOutcome. Les composites prennent l’intersection des événements. Le remboursement du nul entre dans l’espérance sous la forme p × cote + p(nul) − 1. Les probabilités restent non arrondies dans les scores. La grille suppose l’indépendance des buts par défaut. Les paramètres et la version restent inchangés.

Reproduction avec `node scripts/audit-forecast-history.mjs` sur data/predictions-history.json du commit de base. 841 entrées, 57 en attente et 362 réglées sans preuve temporelle suffisante. Les 422 autres ont un identifiant unique, une capture strictement antérieure au coup d’envoi enregistré, une probabilité valide et un statut compatible avec le score. Les 232 recoupements possibles avec le registre de scores du flux concordent. Les archives seules ne certifient ni la date de chaque donnée source ni l’horaire réellement joué après report. Aucune reconstruction a posteriori des 352 vecteurs 1N2 manquants.

| Échantillon | Brier | IC 95 % | Log loss | IC 95 % | Référence uniforme Brier / log loss |
|---|---:|---|---:|---|---|
| Sélection publiée, 422 matchs sur 38 jours | 0,193718 | 0,169244 à 0,219428 | 0,597037 | 0,531938 à 0,667152 | 0,25 / 0,693147 |
| 1N2 complet, 70 matchs sur 7 jours | 0,633309 | 0,583424 à 0,681919 | 1,054336 | 0,983833 à 1,114349 | 0,666667 / 1,098612 |

Brier binaire ou somme des trois carrés 1N2. Logarithme naturel avec plancher 10⁻¹⁵. Bootstrap par date, 2 000 tirages reproductibles. Les intervalles 1N2 incluent la référence, avec seulement sept journées. Le script donne aussi les intervalles de Wilson par tranche. Les tranches sont fermées à gauche, 100 % compris dans la dernière.

Du 12 novembre au 27 décembre 2026, 318 succès sur 422, soit 75,36 % pour 81,26 % annoncés. Dans la dernière tranche, 28 sur 40 pour 93,49 % annoncés. La sélection privilégie les événements probables, ce qui favorise le modèle face à une référence à 50 %. Ces scores ne prouvent aucun avantage économique. Les 422 entrées sont marquées bookmaker, sans preuve reconstituable du décompte historique des opérateurs. Les marchés sans observations admissibles, dont BTTS, ne peuvent pas être évalués séparément. 99 entrées ont une clé de suivi absente ou différente de la recommandation finale. La comparaison de clôture exige la même clé.

| Marché | n | Prévu (%) | Observé (%) | Brier | Log loss |
|---|---:|---:|---:|---:|---:|
| away | 2 | 47,5 | 50,0 | 0,3365 | 0,8682 |
| drawAway | 11 | 83,5 | 63,6 | 0,3160 | 0,9573 |
| home | 8 | 69,5 | 62,5 | 0,2643 | 0,7271 |
| homeAway | 79 | 77,0 | 75,9 | 0,1806 | 0,5459 |
| homeDraw | 25 | 83,2 | 84,0 | 0,1372 | 0,4621 |
| over | 26 | 71,8 | 73,1 | 0,1801 | 0,5447 |
| over15 | 88 | 83,2 | 78,4 | 0,1749 | 0,5410 |
| under | 2 | 63,7 | 50,0 | 0,1863 | 0,5540 |
| under35 | 59 | 79,3 | 74,6 | 0,1945 | 0,5790 |
| under45 | 90 | 85,9 | 75,6 | 0,2011 | 0,6344 |
| under55 | 30 | 87,9 | 70,0 | 0,2586 | 0,8324 |
| under65 | 2 | 96,5 | 100,0 | 0,0013 | 0,0352 |

| Compétition | n | Prévu (%) | Observé (%) | Brier | Log loss |
|---|---:|---:|---:|---:|---:|
| Bundesliga | 37 | 83,8 | 83,8 | 0,1437 | 0,4746 |
| Conference League | 43 | 84,3 | 69,8 | 0,2491 | 0,7671 |
| Coupe de France | 10 | 73,1 | 60,0 | 0,2982 | 0,8885 |
| DFB-Pokal | 5 | 83,9 | 80,0 | 0,1996 | 0,6785 |
| Europa League | 30 | 83,3 | 73,3 | 0,2155 | 0,6531 |
| La Liga | 49 | 82,1 | 79,6 | 0,1711 | 0,5542 |
| Ligue 1 | 36 | 83,0 | 83,3 | 0,1349 | 0,4310 |
| Ligue 2 | 11 | 57,6 | 54,5 | 0,2554 | 0,7033 |
| Ligue des champions | 34 | 82,4 | 64,7 | 0,2482 | 0,7241 |
| Ligue des nations | 48 | 77,9 | 72,9 | 0,2098 | 0,6347 |
| Premier League | 69 | 82,5 | 82,6 | 0,1422 | 0,4564 |
| Serie A | 50 | 80,8 | 72,0 | 0,2181 | 0,6509 |

| Tranche | n | Prévu (%) | Observé (%) | Brier | Log loss |
|---|---:|---:|---:|---:|---:|
| 30 à 40 % | 1 | 39,5 | 100,0 | 0,3654 | 0,9276 |
| 50 à 60 % | 8 | 54,6 | 37,5 | 0,2760 | 0,7454 |
| 60 à 70 % | 11 | 64,7 | 63,6 | 0,2368 | 0,6675 |
| 70 à 80 % | 145 | 76,2 | 78,6 | 0,1679 | 0,5184 |
| 80 à 90 % | 217 | 84,4 | 76,0 | 0,1916 | 0,5851 |
| 90 à 100 % | 40 | 93,5 | 70,0 | 0,2662 | 0,8898 |

## Matrice de vérification

Les lignes Node couvrent les fonctions et scénarios simulés. Les lignes Chromium utilisent des profils neufs sur 127.0.0.1. Aucune session de production.

| Parcours | Situation vérifiée et résultat attendu | Preuve |
|---|---|---|
| Ticket invité | Ajouter, ouvrir, retirer, ajouter, saisir 10,50 €, placer et recharger. Même identifiant, solde 989,50 € et statut non certifié observés | Chromium 1366 × 900 |
| Simple, combiné, système | Mises distinctes ou réparties, indices de lignes, produit des cotes, gain nul ou remboursement | guest-wallet, ticket-math, app, club, phase3 |
| Erreurs | Solde insuffisant, match démarré, cote modifiée, probabilité absente, deuxième choix sur le même match | guest-wallet, app, ticket-restore et contrôle placeGuestTicket |
| Historique | Réutilisation du marché, alerte de prix, cote enregistrée conservée, stockage indisponible | ticket-restore, guest-wallet, bet-history |
| Identité | Portefeuille local séparé, sauvegarde privée sans certification, authentification simulée | guest-wallet, auth-model, lecture de settlePendingBets. Connexion réelle non exercée |
| Résultat | ESPN final complet exigé. Suspendu ou reporté en attente, abandon officiel classé annulé, score provisoire ignoré | historical-settlement, live, phase3 |
| Temps réglementaire | Nouveaux marchés en attente sans les deux périodes vérifiées après prolongation. Les cinq clés historiques gardent le score final selon leur contrat | model.js, regulation-score.js, tests BET-153 et BET-341 |
| Révision | Historique du score corrigé, second règlement ignoré, aucun crédit répété | historical-settlement, guest-wallet, phase3 |
| Statistiques | Distinguer gain brut et profit net, écarter remboursements et attente du dénominateur du ROI, ne pas compter deux fois les tickets certifiés | tests BET-76, bet-history et bilan. Pas de rapprochement exhaustif sur compte connecté |
| Fournisseurs | ESPN indisponible ou incomplet, réponse vide, cote masquée, quota refusé, orientation des équipes, historique sans prix de substitution | calendar-status, propline-odds, the-odds-api, odds-recovery, odds-sync-quota |
| Horloges | Minuit à Paris, changement d’heure, donnée future, 48 h moins 1 ms et 48 h exactes, changement de journée du match | calendar-model, quote-policy, phase3, calendar-status |
| Reprise | Calendrier plus ancien refusé, panne de stockage, dernières données signalées, cache de plusieurs jours évalué par horloge simulée | fixture-cache, calendar-status, odds-cache, pwa-worker |

Les noms abrégés renvoient à tests/*.test.js. Les six tests ajoutés dans tests/phase3.test.js couvrent aussi les moyennes 0,01, 1,4 et 10, le 1N2, les compléments, la double chance, le handicap européen, le BTTS analytique et le score exact 1 à 0.

### Chaîne de données

ESPN fournit calendrier, forme et résultats. update-fixtures.mjs utilise PropLine et The Odds API pour la Ligue 2. Les workflows de diagnostic fournisseur ne constituent pas une preuve de couverture commerciale. Le workflow update-fixtures réserve le quota avant appel et vérifie le créneau de Paris avec rattrapage horaire. update-results est planifié à la minute 20. sync-supabase.mjs lit les paris en attente, rapproche les sélections par identifiant et passe par la RPC settle_bet. Ni exécution distante ni migration.

Le service worker exclut /data/ et tente le réseau avant le cache de ressources. Le calendrier a son cache séparé. Les seuils de fraîcheur sont 26 h pour le calendrier, 90 minutes pour les résultats consolidés et strictement moins de 48 h pour les prix. Dix bookmakers distincts par sélection demeurent nécessaires, avec une cote strictement supérieure à 1,15 pour le conseil. La date de collecte ne rajeunit pas une offre antérieure.

API-Football intervient pour les portraits, avec rapprochement prudent et repli ESPN. Les xG de recherche proviennent de Sportmonks ou PitchAPI selon publish-match-xg.mjs. Le fichier disponible contient dix observations PitchAPI. Les tests de données futures, absentes ou ambiguës passent. Ces observations après match ne servent pas à recalculer la prévision du même match.

## Mesures locales et accessibilité

Lighthouse 13.9.1 mobile, Chromium sans interface, accueil préparé par prepare-pages, serveur Python sans compression, HTTPS externe bloqué. Une mesure par état, charge concurrente variable. Les variations ne permettent pas d’attribuer un gain aux corrections.

| Indicateur | main | Deux lots |
|---|---:|---:|
| Performance | 36/100 | 37/100 |
| Accessibilité, bonnes pratiques, SEO | 100 chacun | 100 chacun |
| LCP | 6,081 s | 5,884 s |
| Temps de blocage total | 4,846 s | 4,815 s |
| CLS | 0,053 | 0,053 |
| Octets transférés Lighthouse | 3 204 774 | 3 205 001 |

Priorité élevée pour le suivi des performances. fixtures.json représente 1 868 740 octets, components.css 257 890 et app.js 251 634. L’accueil reste lent. Mesurer la compression et le profil CPU sur l’hébergement réel avant de découper le flux ou modifier le calendrier de chargement.

Contrôle distinct en 360 × 800, latence 150 ms, débit descendant 200 000 octets/s, cache froid, service worker bloqué. Octets CDP des requêtes terminées cinq secondes après load, donc hors transferts encore en cours. Les premières mesures comparables utilisent le même profil avec injection axe-core autorisée localement après mesure.

| Page | Octets avant / après | Premier contenu avant / après | Fin de chargement avant / après |
|---|---:|---:|---:|
| Accueil | 1 315 203 / 1 315 325 | 3,484 / 3,972 s | 8,156 / 9,752 s |
| Bilan | 455 946 / 456 051 | 2,684 / 2,596 s | 3,056 / 2,964 s |

Aucune exception JavaScript non interceptée ni violation axe-core observée sur ces deux vues. Le contrôle interactif au clavier sur ordinateur a parcouru le lien d’évitement et les onglets, ouvert Mon ticket par Entrée puis rendu le focus au déclencheur avec Échap. À 20 puis 40 cycles d’ouverture et fermeture, après ramasse-miettes, 5 234 nœuds et 265 écouteurs dans les deux cas, tas JS de 5 710 324 puis 5 732 240 octets. Observation courte, insuffisante pour exclure une fuite lente. Ces contrôles du tiroir et de la mise précèdent le dernier garde-fou de calendrier.

Avec service worker actif, rechargement hors ligne après mise en cache des deux espaces shell et calendrier. Trois rencontres conservées avec le message « Actualisation impossible. Dernières données disponibles. »

## Validation et limites

Node 20 comme dans le workflow Pages. npm test donne 616 succès sur main, 622 sur BET-481, 617 sur BET-482 et 623 ensemble, sans échec ni omission. La première tentative sous Node 24 en environnement restreint avait échoué à lire la sortie JSON du sous-processus de prediction-evaluation. La cause exacte reste indéterminée. npm run format:check, node scripts/prepare-pages.mjs (106 modules), node scripts/check-links.mjs (98 documents), node scripts/check-migrations.mjs (66 migrations) et node scripts/audit-pages.mjs passent. Le seul chemin non atteint est /404.html, sans erreur d’audit.

À décider par le propriétaire avant tout changement de politique :

- Conserver le règlement unique des tickets déjà payés ou définir une régularisation traçable après correction officielle. Le registre et le bilan peuvent évoluer alors que les tickets clos restent figés. Risque de divergence élevé en cas de révision. Aucun débit ou crédit rétroactif.
- Conserver la règle des cinq marchés historiques pour les prolongations ou versionner une future règle. Ne pas réinterpréter les anciens paris.
- Décider d’une étude prospective de calibration sur davantage de journées. Aucune variante activée et aucun seuil ajusté.

Les essais ne couvrent pas une session Supabase réelle, la concurrence entre plusieurs appareils, la totalité des écrans authentifiés, les fournisseurs en direct, le déclenchement réel des Actions ou un téléphone physique. Les tests SQL sur base vierge n’ont pas été exécutés. Aucune migration modifiée. Les contrôles locaux ne valent pas autorisation de déploiement.
