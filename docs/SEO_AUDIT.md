# Audit et livraison SEO PronoSafe

Branche `BET-270-architecture-seo`. Audit du dépôt BetOptimum et du site public du 7 décembre 2026.

## Phase 1 — Diagnostic

| Périmètre | Existant et constat | Priorité |
| --- | --- | --- |
| Rendu public | HTML statique sur GitHub Pages et modules JavaScript natifs. L’artefact prépare un aperçu de l’accueil. Les onglets en fragments servent à l’application. Le sitemap public contient trois URL. | Générer les pages de recherche en HTML et alimenter le sitemap depuis ces pages. |
| Routes | L’accueil, le sitemap et le fichier de vérification Google répondent en 200. Les URL publiques d’analyses, de compétitions et de méthodologie répondent en 404 avant ce lot. HTTP et www redirigent en 301 vers le domaine canonique HTTPS. L’accueil avec une requête conserve son URL canonique. | Étendre le catalogue et fournir la page 404 de l’artefact GitHub Pages. |
| Collecte | ESPN fournit le calendrier, les scores et les classements. football-data.org et ESPN apportent les séries récentes selon la couverture. Le pipeline fournit les cotes via PropLine et le secours The Odds API, avec cache, quota et contrôle par marché. Le premier instantané local datait du 28 novembre. La branche de livraison a été rebasée sur main du 7 décembre. | Exposer la date de chaque source et conditionner l’indexation à la qualité et à la disponibilité des données. |
| Modèle | Les fonctions pures de Poisson sont partagées entre le navigateur et la collecte. Le registre historique conserve une sélection publiée par rencontre. Le 1N2 complet a besoin d’un registre propre avant publication par rencontre. | Capturer le vecteur de probabilités et séparer son stockage du résultat. |
| Comptes et données privées | Auth Supabase, RPC et RLS pour les tickets certifiés, état local invité et préférences. Les vues personnalisées dépendent d’une session. | Produire le HTML à partir du flux sportif public et du registre public uniquement. |
| Erreurs et responsive | Le calendrier a des états vide, chargement, erreur et cache. Le remplacement de l’aperçu pouvait afficher puis retirer le message « aucun match », avec un décalage marqué sur mobile. | Attendre la confirmation du flux avant d’afficher cet état. Contrôler le rendu à plusieurs largeurs. |
| Mesure | Le fichier de vérification Google est joignable. La propriété Search Console, les exports et une configuration GA4 active ne sont pas vérifiés. AdSense figure dans le HTML public. | Préparer les signaux et la recette de consentement. |

## Phase 2 — Plan et points de vigilance

- Réutiliser `prepare-pages.mjs`, les workflows de calendrier et de scores et les fonctions de Poisson déjà exploitées par le site.
- Garder les anciennes pages d’entrée, les fragments, les formulaires de connexion et les données de compte hors du générateur.
- Utiliser l’identifiant ESPN comme clé du registre. Fixer la première URL et les probabilités à la capture. Mettre à jour uniquement le résultat et sa provenance.
- Tester l’artefact servi par la préparation GitHub Pages. Valider le contenu hors JavaScript et les parcours interactifs dans Chromium.

## Phase 3 — Fichiers et comportement

- `scripts/seo/pages.mjs`, `render.mjs` et `styles/seo.css` génèrent les hubs publics, les pages sportives, la transparence et la page 404. Le sitemap est recalculé par `prepare-pages.mjs`. Les pages sous le seuil affichent un état explicite et un `noindex,follow`. Le canonique utilise le domaine de production et le chemin sans paramètres.
- `scripts/seo/snapshots.mjs` et `data/seo-forecasts.json` capturent le premier calcul admissible avant le coup d’envoi. La politique de lancement retient les affiches mises en avant ou de priorité ≥ 70 parmi huit compétitions, avec au moins trois résultats exploitables par équipe et un 1N2 complet. Une fiche sans score final sort du sitemap 48 heures après le coup d’envoi. Le registre démarre vide.
- `scripts/seo/standings.mjs` utilise le même service ESPN que les classements interactifs. La collecte est limitée à huit compétitions, avec un cache de douze heures, un délai maximal de six secondes par appel et une date visible. Les classements de plus de sept jours restent accessibles par le lien interactif.
- Les moyennes domicile et extérieur et les confrontations s’appuient sur les matchs réellement disponibles. Les championnats et équipes affichent les tailles d’échantillon. Les données manquantes restent signalées.
- `scripts/seo/content.mjs` porte les guides. `scripts/seo/articles.mjs` contient douze articles relus dans ce lot. Pour ajouter un article, saisir son titre, sa description, ses sections et les liens pédagogiques, puis relire l’artefact avant fusion. Les exemples chiffrés servent uniquement à illustrer les calculs.
- `/performances/` réutilise la règle de mise et les filtres de `predictionReport`. Le tableau distingue le registre général et l’échantillon à cotes bookmaker vérifiées. Par choix éditorial, le ROI est indiqué comme insuffisamment documenté sous 30 pronostics réglés dans chaque groupe.
- `index.html`, `app.js` et `style.css` améliorent titres, navigation explorée et stabilité au démarrage. `npm start` sert maintenant l’artefact complet. Les modifications de publication restent dans la branche.

## Phase 4 — Recette

- `npm test` comprend les contrôles du sitemap, des canoniques, des schémas JSON-LD et des garde-fous du registre. `node scripts/check-migrations.mjs` vérifie les empreintes des migrations existantes. `node scripts/check-module-paths.mjs` vérifie l’artefact, `node scripts/check-links.mjs` vérifie les liens de documentation.
- La suite Node a exécuté 551 tests avec succès dans l’environnement de recette. Deux recettes navigateur historiques reproduisent leurs échecs sur main : l’ancien sélecteur du conseil du jour et une assertion de troncature des noms qui attend une ellipse sur une ligne.
- Le flux public a fourni onze rencontres admissibles lors d’un essai en mémoire. La réponse réelle ESPN Ligue 1 a normalisé un groupe de dix-huit équipes. Ces essais n’alimentent pas le registre versionné.
- Chromium a contrôlé l’accueil, le calendrier, la Ligue 1, le bilan et les guides sur des écrans de 320, 390 et 1 440 px. Sur l’artefact rebasé et avec les requêtes externes bloquées pour la recette, l’accueil a mesuré un LCP de 0,40 à 1,61 s et un CLS de 0,015 au plus. Les pages éditoriales et sportives testées ont eu un CLS de 0. L’INP et les percentiles de terrain Google restent à mesurer après publication.

## Phase 5 — Tableau de bord et consentement

Dans Search Console, utiliser la propriété du domaine canonique et soumettre le sitemap après validation de la mise en ligne. Suivre sur 28 jours les clics, les impressions, le CTR et la position moyenne, comparés aux 28 jours précédents, par requête et par page d’entrée. Ajouter un suivi hebdomadaire des URL indexées, des URL exclues, des erreurs 404 et des Core Web Vitals par type d’appareil. Ventiler les pages par préfixe `/analyses/`, `/competitions/`, `/equipes/` et `/conseils/`. Les mesures de terrain visées au 75e percentile sont LCP ≤ 2,5 s, INP ≤ 200 ms et CLS ≤ 0,1.

| Événement GA4 à raccorder | Signal préparé |
| --- | --- |
| `view_match_analysis`, `view_competition`, `view_team` | Attribut `data-measurement-page` dans le HTML de chaque fiche. |
| `sign_up`, `login` | Événements DOM locaux après inscription confirmée ou connexion par le formulaire. Le retour OAuth et les liens magiques demanderont une validation dédiée. |
| `add_to_favorites` | Événement DOM local à l’ajout d’une équipe ou d’une compétition dans le calendrier. |
| `create_virtual_ticket` | Événement DOM local après enregistrement invité ou confirmation serveur. |

BET-448 raccorde les vues au flux Web GA4 après un accord distinct pour la mesure d’audience. Refus et acceptation sont accessibles dès la première visite et modifiables depuis le pied de page. La révocation désactive le tag, efface les cookies du flux et recharge la page. Les vues utilisent le chemin seul et distinguent le raccourci mobile avec `display_mode=standalone`. Les autres signaux locaux restent dans le navigateur. Dans GA4, la mesure améliorée des interactions est à laisser désactivée pour ce flux ; le site envoie lui-même les vues de page. Contrôler la réception dans Temps réel depuis un téléphone réel après le déploiement.

## Étape 7, contrôle du 8 décembre 2026

L’audit de suivi utilise le dépôt courant GitHub Pages, révision de base `56f2d4e`, et le sitemap servi par PronoSafe. Les 201 URL du sitemap public contrôlées répondaient en HTTP 200 après suivi des redirections, avec un seul H1, un title, une description et un canonique correspondant à l’URL du sitemap. Aucun title ni aucune description en double dans cet échantillon. L’artefact local contenait également 201 URL indexables. Les nombres de fiches varient à chaque collecte. [Sitemap public](https://pronosafe.fr/sitemap.xml)

| Routes | État observé et intervention |
| --- | --- |
| `/` | Accueil éditorial et interactif. Les analyses de calendrier et un aperçu du registre sont pré-rendus. Le title, le H1, les descriptions, les cartes sociales et les schémas de site et d’application existaient déjà. |
| `/pronostics-foot/`, `/pronostic-foot-du-jour/`, `/matchs/`, `/analyses/`, `/analyses/{match}-espn-{id}/` | Le guide explique le 1N2, le calendrier recense les rencontres et les fiches documentent les données disponibles. Les descriptions des fiches mentionnent désormais la date et reflètent le score ou les probabilités réellement présents. Le titre Article correspond au H1. Les fiches qui ne satisfont pas les critères du registre conservent leur directive `noindex`. |
| `/statistiques-football/`, `/competitions/`, `/competitions/{competition}/`, `/equipes/`, `/equipes/{equipe}-{id}/` | Pages de statistiques par compétition ou équipe, avec résultats, classement ou moyennes selon les sources. La règle actuelle exige au moins deux résultats ou un classement exploitable pour indexer une fiche d’équipe. Le guide de statistiques renvoie vers un article sur la comparaison de la forme. |
| `/probabilites-football/`, `/comparateur-cotes/`, `/methodologie/`, `/faq/`, `/conseils/`, `/conseils/{article}/` | Guides et articles statiques. Les liens relient la lecture du 1N2, la méthode d’analyse et le lexique. Les pages existantes couvrent les sujets demandés. |
| `/bilan-des-pronostics/`, `/performances/`, `/lexique-des-paris/` | Le bilan documente les conventions et l’intégrité du registre, tandis que Performances détaille les comparaisons par période, compétition et marché. Le lexique se concentre sur les définitions et les calculs. Open Graph, Twitter Cards et un schéma Article aligné sur le H1 sont ajoutés au bilan et au lexique. |
| `/simulateur-bankroll/`, `/#bankroll` et vues de compte | Le premier chemin est un guide public statique. Le fragment et les autres vues de compte appartiennent à l’application et n’ont ni entrée de sitemap ni page générée dédiée. Les données de session et de simulation personnelle restent dans leurs parcours existants. |
| `/confidentialite/`, `/404.html`, `/google9d3b820d95b3f0f8.html` | Pages hors sitemap. Confidentialité reçoit une description, une hiérarchie H1–H2 et un `noindex` accessible aux robots. La 404 conserve `noindex,follow` et ses liens de reprise, sans canonique ni données structurées. Le fichier Google est un jeton de vérification brut et ne contient volontairement aucun H1, title ou texte éditorial. |

Les variantes `/index.html` observées sur l’accueil, le bilan et le lexique répondaient en 200 avec un canonique vers la version sans nom de fichier. Les variantes sans barre finale des deux pages éditoriales ainsi que `http://pronosafe.fr/` et `https://www.pronosafe.fr/` rejoignaient le canonique en un saut. Une URL inexistante répondait en 404 en production. La redirection HTTPS de `pronosafe.eu` n’a pas pu être confirmée, le proxy de recette ayant renvoyé un 403 sur le tunnel. Les redirections d’hébergement n’ont pas été modifiées.

Le sitemap fait foi pour la liste exhaustive des URL indexables à chaque génération. `robots.txt` reste ouvert à l’exploration pour permettre aux moteurs de lire le canonique et les directives `noindex`. Le pré-rendu GitHub Pages couvre les métadonnées et le contenu public avant JavaScript. Les filtres, le compte et les tickets restent interactifs. L’artefact contrôlé ne présentait ni lien interne vers une page absente ni URL du sitemap orpheline. L’étape réutilise le générateur et les données existants, sans nouveau framework ni appel réseau de rendu.

### Vérifications Search Console après publication

1. Soumettre `https://pronosafe.fr/sitemap.xml` dans la propriété de domaine et vérifier la dernière lecture et le nombre d’URL découvertes.
2. Inspecter l’accueil, le bilan, le lexique, la méthodologie et un exemple de chaque type de fiche. Comparer le canonique déclaré au canonique sélectionné par Google et vérifier le HTML du test en direct. Inspecter aussi une variante `index.html` pour vérifier la consolidation.
3. Vérifier la détection du `noindex` sur Confidentialité et sur une fiche volontairement non indexable, le statut 404 d’une URL inexistante et l’absence d’URL personnelles dans les pages indexées.
4. Suivre les pages explorées ou découvertes mais non indexées par préfixe. Tester les articles et le fil d’Ariane dans les outils de validation de Google et de Schema.org. Les champs renseignés décrivent les éléments visibles, sans inventer d’avis, de note ni d’auteur pour les deux pages modifiées.
5. Contrôler les Core Web Vitals sur mobile et ordinateur et comparer les clics, impressions et CTR par type de page. La propriété Search Console n’a pas été modifiée pendant cette intervention.
