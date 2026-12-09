# PronoSafe · mesure de l’utilisation et de la fidélisation

## Audit

La branche de production possède déjà la balise GA4 du flux PronoSafe et le bandeau BET-448. Les événements produit réutilisent cette balise et le même choix de consentement. Les diagnostics mobiles et les calculs de `src/history/analytics.js` restent locaux. La réception des nouveaux événements dans la propriété GA4 reste à vérifier.

## Taxonomie

| Événement GA4 | Déclenchement |
|---|---|
| `analysis_view` | Fiche de match effectivement ouverte ou ouverture volontaire du panneau Détails du modèle. |
| `simulation_create` | Ticket invité créé avec succès. Un ticket constitue une simulation, quelle que soit sa formule. |
| `simulation_save` | Nouvelle version non vide de la simulation invitée écrite avec succès dans le compte. La simple persistance locale est déjà comprise dans le parcours de création. |
| `result_view` | Entrée dans Mes paris ou Résultats du modèle par la navigation de l’application. Compte une consultation de la rubrique, y compris si elle est vide. |
| `sign_up` | Inscription email acceptée par Supabase avec un nouvel utilisateur. |
| `account_confirm` | Email confirmé immédiatement à l’inscription ou session issue du lien de confirmation. Un lien expiré, une reconnexion ordinaire ou un renvoi ne compte pas. |
| `add_to_favorites` | Équipe ou compétition ajoutée explicitement aux favoris. |
| `share` | Copie réussie du lien public de l’analyse. |

Les paris certifiés et la génération de suggestions de combinés sont des usages distincts du ticket de simulation invité. Le navigateur ne dispose pas d’un signal fiable distinguant une première inscription Google d’une connexion Google, ni d’un signal de copie manuelle dans le dialogue de secours. Les comptes confirmés hors application ou sans accord au moment du retour ne sont pas observés. Les volumes GA4 ne constituent donc pas un registre des comptes.

## Configuration et confidentialité

Le module `src/core/audience-measurement.js` contient l’identifiant public `G-H4X8MPJ9V9` du flux Web PronoSafe. Le navigateur charge la balise GA4 après l’accord du visiteur. Le flux doit recevoir uniquement la balise de cette application. Dans les réglages GA4, désactiver la mesure améliorée, la collecte de données fournies par les utilisateurs, Google Signals et les fonctionnalités publicitaires. Le code désactive les pages vues automatiques et en envoie une au démarrage consenti. Choisir l’identité de reporting basée sur l’appareil et vérifier les paramètres de conservation et l’information publiée dans Confidentialité avant d’activer le flux.

Le choix se fait via le bandeau de mesure d’audience. Les préférences sont accessibles dans le pied de page. Refus et accord ont la même présentation. Le choix expire après 180 jours. Le retrait désactive la collecte, supprime les cookies GA4 du flux sur l’hôte et se propage aux autres onglets. Seuls les noms autorisés, l’URL publique normalisée, le titre de page et l’origine du référent sont fournis à GA4. Aucun paramètre ni fragment brut d’URL, identifiant de compte, identifiant de match, montant ou contenu de ticket n’est envoyé par l’instrumentation. GA4 utilise son identifiant de navigateur après accord. Les événements produit couvrent l’application principale. La balise existante reste active après accord sur les pages éditoriales qui l’intègrent.

## Indicateurs GA4

| Indicateur | Définition et rapport |
|---|---|
| Activation | Exploration en entonnoir fermé `first_visit → analysis_view`, avec une fenêtre de 24 h. Le dénominateur est constitué des nouveaux navigateurs mesurés. |
| Utilisateurs actifs | Métrique native Utilisateurs actifs, par jour ou période. |
| Retour J7 et J30 | Exploration de cohortes quotidienne, inclusion à la première visite, retour sur `session_start`, calcul standard au jour exact J7 ou J30. N’utiliser que les cohortes dont la fenêtre est terminée. |
| Analyses consultées, simulations créées, comptes confirmés | Nombre d’événements `analysis_view`, `simulation_create` et `account_confirm`. |
| Visite organique vers première analyse | Même entonnoir d’activation, filtré sur le groupe de canaux par défaut du premier utilisateur « Organic Search ». La classification dépend de la présence du référent moteur. |
| Usage lors du retour | Dans les cohortes de retour, examiner `analysis_view`, `result_view` et `simulation_create` comme critères de retour, séparément. Ces observations décrivent les actions au retour. |

## Recette

Les tests Node vérifient l’absence de tag et de commandes sans accord, après refus et pour un choix déjà expiré. Ils vérifient aussi un chargement unique, l’absence de rejeu des actions antérieures à l’accord, le retrait dans la page et la suppression du contexte privé des commandes.

Pour la recette de réception, utiliser un flux de test et un navigateur vierge. Ouvrir les outils réseau et GA4 DebugView. Sans choix et après refus, constater l’absence de requête de balise et de collecte GA4. Après accord, vérifier une page vue et chaque action positive de la taxonomie. Vérifier également l’absence d’un second événement lors d’un nouveau rendu, d’une sauvegarde identique, d’un onglet déjà actif ou d’un échec de copie. Refaire la recette avec confirmation reçue par email puis avec un lien expiré. Contrôler les charges réseau, y compris sur un lien d’authentification avec fragment, et vérifier que consentement retiré, aucune nouvelle requête de mesure ne part. Le test local des commandes ne valide pas DebugView ni les rapports de la propriété.
