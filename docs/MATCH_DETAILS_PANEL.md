# BET-192 · Détails secondaires par match

Inventaire replié : forme et statistiques synthétiques, comparaison des bookmakers et accès à la fiche complète. Équipes, horaire/statut, sélection, cote, EV numérique, action et réserves essentielles restent visibles. Le bouton Voir les détails (44 px minimum) contrôle un panneau identifié par le match ; aria-controls, aria-expanded et région nommée sont cohérents.

Le contenu de ce panneau provient du calendrier déjà chargé : aucune récupération réseau supplémentaire, donc aucun état artificiel de chargement ou Réessayer n’est ajouté. Les données de forme absentes gardent leur explication. La comparaison conserve son chargement DOM à la demande ; la fiche complète conserve son propre mécanisme de récupération et ses états d’erreur. L’état ouvert est indépendant par match, conservé après sélection, favori, filtrage ou nouveau rendu. Le cache de rendu ignore uniquement les attributs d’ouverture pour préserver les nœuds et le focus. Apparition 120 ms, désactivée avec réduire les animations.

Recette : `NODE_PATH=/tmp/bet-ui-tools/node_modules node scripts/check-match-details-panel.cjs`, huit largeurs 375 à 1440, clair/sombre : fermeture initiale, contenu essentiel visible, activation Espace, attributs, indépendance, sélection et filtre, fermeture sans ajout de pari ni perte de focus. 385 tests Node réussis.

BET-345 : « Comprendre le pronostic » ouvre un accordéon natif utilisable au clavier. Le panneau comprend la forme sur cinq matchs, les moyennes de buts marqués et encaissés et une table cote réelle / cote juste (`1 / probabilité`, remboursement pris en compte pour DNB). Aucune cote juste ne remplace une offre réelle ; les données absentes sont signalées. L'état ouvert persiste par match après un nouveau rendu.

BET-360 : le bouton « Stats » (« Voir les stats » sur desktop) se trouve dans la barre supérieure du bandeau de 125 px, à côté de la compétition et des badges. Il ouvre directement « Comprendre le pronostic » du match concerné, place le focus sur son résumé et fait défiler jusqu’au panneau. Le défilement est immédiat avec réduire les animations. `aria-controls` désigne le panneau et `aria-expanded` suit aussi sa fermeture manuelle. L’ouverture reste indépendante entre les cartes et persiste après sélection. Le panneau ne présente pas de xG observés inventés : leur indisponibilité est explicitement signalée.

Recette : `NODE_PATH=/tmp/bet-ui-tools/node_modules node scripts/check-header-stats.cjs`, huit largeurs de 320 à 1440 px en clair/sombre. Contrôles : hauteur, pastille 38 px à 15 % d’opacité, absence de collision des badges et du bouton, ouverture au clavier, focus, bonne carte, contenu statistique et comparaison des cotes, fermeture et état conservé après ajout d’une sélection. Photos et logos sont simulés ; aucun téléphone physique utilisé.

## Portraits de la composition

Chaque jour, le workflow examine un club par championnat (Ligue 1, Premier League, Liga, Serie A, Bundesliga et Ligue 2), en série, et dépose les résultats Wikimedia Commons dans un artefact portraits-a-verifier par compétition. Un cycle couvre tous les clubs en 18 à 20 jours si la composition des divisions reste stable. En cas d’indisponibilité ESPN, la collecte utilise uniquement les joueurs du club demandé dans config/portrait-roster.json. La Ligue 2 conserve la collecte en direct.

Pour renouveler les 96 effectifs des cinq grands championnats, lancer `python3 scripts/player-portraits.py refresh` puis vérifier les mouvements avec `node scripts/portrait-coverage.mjs > couverture.csv`. Ce décompte utilise les identifiants ESPN présents dans les effectifs et le catalogue local. Il exclut les URL distantes et ne prédit pas la couverture d’un onze particulier. Les effectifs de secours ne sont pas publiés dans le site.

Pour la collecte initiale des cinq championnats, les pages de catégorie Wikimedia ont été rapprochées par nom complet unique, année de naissance et catégorie sportive. Les vignettes ont ensuite été contrôlées avant import. Pour les recherches suivantes, vérifier ces éléments avant publication. Si Wikimedia est indisponible, pending.json conserve les identifiants ESPN et les liens de recherche à reprendre. Aucun résultat brut n’est publié. Pour cibler un club en local, exécuter `python3 scripts/player-portraits.py search 160 fra.1`.

Dans candidates.json, sélectionner une seule photo par joueur après contrôle de la fiche source, de l’identité (nom, club ou sélection et identifiant ESPN), des droits et du crédit. Enregistrer les entrées retenues dans un tableau JSON séparé et ajouter à chacune le champ `"crop": [x, y, côté]` en pixels de la vignette thumb, depuis le coin supérieur gauche. Exécuter `python3 scripts/player-portraits.py import selection.json` avec ImageMagick installé. Contrôler les WebP et les crédits avant de versionner portraits/ et src/matches/player-catalog.js. Les recadrages sont diffusés sous la même licence que leur source.

Sur mobile, simuler un échec des images ESPN puis vérifier la photo locale, les crédits, le changement de côté et la fermeture. Bloquer aussi le WebP pour vérifier les initiales.

### Recette du terrain commun

Quand les deux onze sont disponibles, « Les deux » présente le domicile en haut et l’extérieur en bas. Le filtre par équipe conserve une vue individuelle, gardien en bas. Les cartons, buts et remplacements ne figurent que sur les compositions officielles. Aucun événement du match précédent n’est reporté sur une composition probable. Une URL explicite ESPN reste prioritaire, suivie de la photo locale, de l’URL ESPN déduite et enfin des initiales.

Après préparation de Pages, lancer `NODE_PATH=/tmp/bet-ui-tools/node_modules node scripts/check-header-stats.cjs` avec le site servi localement sur le port 4173. La recette vérifie les 22 titulaires, le détail au toucher, le passage à 11 joueurs, les symboles et la fermeture sur quatre largeurs et deux thèmes.

### Complément API-Football

Le serveur de collecte utilise exclusivement le secret Actions `API_FOOTBALL_KEY` pour interroger `status`, `teams` et `players/squads`. Le site ne contient que des identifiants numériques publics dans `src/matches/api-player-photos.js`. Aucun fichier image API-Football n’est recopié dans le dépôt. Le navigateur demande le portrait à media.api-sports.io sans envoyer le référent. L’ordre de chargement est la photo explicite ESPN, le WebP local ou à défaut le portrait API-Football, l’essai sur le CDN ESPN puis les initiales.

La correspondance suppose un nom unique dans le club, éventuellement abrégé à l’initiale du prénom, et au moins six joueurs concordants représentant au moins un quart de l’effectif. Si le club n’a pas d’identifiant fournisseur confirmé, sa recherche utilise le pays et le nom avant le contrôle d’effectif. La collecte élimine les URL étrangères au fournisseur, les réponses invalides, les petits fichiers et les empreintes d’image répétées dans un lot. Une image distincte ne garantit pas l’identité ou la qualité du portrait. Ne pas automatiser la réutilisation des contenus pour d’autres usages.

Le lancement manuel de « Vérifier les portraits des cinq championnats » produit un diagnostic sans publication. Cibler les clubs par identifiant ESPN pour économiser les requêtes. Le rattrapage programmé du 13 décembre 2026 concerne uniquement les équipes sans aucune correspondance API-Football, dans la limite de 10 requêtes et du quota disponible. Le calendrier publie les ajouts au prochain déploiement. Pour vérifier le résultat, utiliser `node scripts/portrait-coverage.mjs`. Le relevé du catalogue Wikimedia du 12 décembre reste un instantané des seuls portraits locaux.
