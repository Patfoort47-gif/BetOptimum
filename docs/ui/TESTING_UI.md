# Recette des parcours publics et du Club

L’application reste sans dépendance npm de production. Les outils ci-dessous sont uniquement destinés à la recette locale.

Prérequis vérifiés : Node 24, Chromium, Playwright 1.62.1 et axe-core 4.14.0. Si nécessaire, installer les outils hors du dépôt :

```sh
npm install --prefix /tmp/bet-ui-tools --no-audit --no-fund playwright@1.62.1 axe-core@4.14.0
```

Dans `/workspace/BetOptimum`, lancer `npm start` dans un terminal, puis dans un second :

```sh
NODE_PATH=/tmp/bet-ui-tools/node_modules node scripts/check-public-ui.cjs
```

Le script refuse un serveur distant et simule le module comptes et les réponses de données. Aucun email, compte, achat ou pari réel n’est créé. Il vérifie les erreurs et confirmations de l’interface ; il ne remplace pas les tests des RPC de production. Les appels externes sont bloqués pour garder une recette déterministe.

Variables facultatives : `BET_BASE_URL` (serveur local), `BET_CHROMIUM` (exécutable), `BET_UI_TOOLS` (installation d’axe-core), `BET_UI_REPORT` (rapports JSON et captures, `/tmp/bet-ui-report` par défaut).

Scénarios : stockage interdit, aides au clavier, Club non configuré, détails conservés, double clic, envoi incertain, cote refusée, match commencé/annulé, filtres et échantillon vide, panne réseau avec/sans calendrier, connexion simulée sans pari automatique, liens directs personnels, navigation clavier et retour de fiche. Les assertions ne sont pas remplacées par une simple présence de port ou une capture.

`npm test` complète cette recette avec les tests du domaine, notamment envois idempotents, calcul du bilan et dates des sources.

## Fluidité et chargement (BET-126)

```sh
NODE_PATH=/tmp/bet-ui-tools/node_modules node scripts/check-performance.cjs
```

Vérifie à 360 et 1280 px : archive lente sans blocage du calendrier, absence de fiches au démarrage, chargement au clic, conservation des cartes et détails ouverts pendant sélection et mise, modification d’une autre carte, absence de rendu du bilan caché, URL de données stables et archive mutualisée. Les données et comptes sont simulés, les appels externes bloqués. Les mesures de latence d’interaction locales sont documentées dans `docs/PERFORMANCE_BET126.md`.

### Ticket et compte sur téléphone (BET-377)

Sur Safari iOS et Chrome Android, ouvrir le ticket invité vide, rejoindre le calendrier,
ajouter un pronostic, ouvrir le ticket, retirer la dernière sélection et vérifier le retour
au message vide. Refaire le parcours avec un pari simple, combiné et système.

Avec le clavier ouvert, saisir `12,50`, puis effacer le montant et essayer `12,345`.
Vérifier le message lié au champ, le total, le défilement jusqu’à l’action, puis fermer
le tiroir et vérifier le retour du focus. Simuler avec un montant valide et retrouver
le pari dans Mes paris en mode invité.

Depuis le calendrier, ouvrir l’inscription, la connexion et la récupération du mot
de passe. Vérifier le passage entre champs, la visibilité du champ actif et de
l’action avec le clavier ouvert, les erreurs de formulaire et le retour au calendrier.
Utiliser un compte de test pour vérifier les liens de confirmation et de récupération.

### Accueil les jours sans match (BET-371)

La recette Chromium `scripts/check-matches-empty.cjs` vérifie l’accès en un
appui au prochain créneau daté et au bilan en l’absence de prochain match.
Contrôler le résultat en clair et sombre à 320, 360, 390 et 430 px, puis un
jour avec des matchs et un filtre volontaire. L’état de chargement ou
d’erreur se vérifie séparément.

Montrer ensuite l’accueil pendant trois secondes à cinq personnes sur
téléphone. Demander ce que permet le site et où elles appuieraient aujourd’hui.
Noter le premier geste et la compréhension des analyses, des cotes et des
tickets virtuels. Cette observation requiert des participants et ne découle
pas de la recette automatisée.

## BET-467 · Finitions du calendrier et des onglets

Dans une session invitée, contrôler en thème nuit à 320, 360, 375, 390, 412, 430, 768, 1024 et 1440 px, puis à 200 % de zoom.

1. Depuis le bas de Matchs, ouvrir Pronostics, puis charger directement `#analyses`. Le titre et le filtre de statut doivent commencer sous la barre fixe. Vérifier les raccourcis sur ordinateur, le focus clavier et le retour à Matchs.
2. Changer de date au toucher, avec les flèches et au clavier. Vérifier la visibilité du jour choisi après rotation. Consulter Classement, Équipes, Buteurs et Passeurs, puis ouvrir une fiche de match à venir et une fiche terminée. Parcourir chaque onglet et faire défiler le contenu au clavier.
3. Vérifier la taille des actions des conseils et la mention de fraîcheur sans dépendre de la couleur. Ouvrir Mon ticket, puis Générateur. À taille de texte normale, les libellés tiennent sur une ligne. Fermer et vérifier le retour du focus.
4. Dans Simulations, contrôler le solde et les actions en mode invité. Dans Bilan, changer de période et réinitialiser les filtres. Vérifier le rendement, le taux de réussite, les pertes et les avertissements. Atteindre le tableau de calibration avec Tab et le parcourir avec les flèches.
5. Contrôler les dialogues publics au clavier, leur fermeture avec Échap et le retour au déclencheur. Distinguer une source sportive indisponible d’un défaut de présentation.
