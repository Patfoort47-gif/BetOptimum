# BET-383 · Proposition de synchronisation

En mode invité, Mes simulations propose la synchronisation après une simulation
sauvegardée sur l’appareil. Le lien ouvre l’inscription existante et conserve
l’accès à la connexion. « Continuer en invité » masque la proposition sur cet
appareil. Au retour de la connexion ou de la confirmation sur le même appareil,
le parcours revient à Mes simulations. La copie privée de la simulation reste
distincte des paris certifiés. Aucun écran de notifications ne fait partie de
ce parcours.

## Recette volontaire

Présenter le but de l’étude et demander l’accord pour le relevé manuel. Dans
chaque semaine et selon la disponibilité des matchs au premier chargement,
répartir les nouveaux participants entre les liens `?etude-sync=proposition` et
`?etude-sync=temoin`. Le témoin conserve l’accès ordinaire à la création d’un
compte dans Mes simulations. Partir d’un profil de navigateur vierge. Relever les
données locales de `localStorage.getItem('betoptimum-sync-study')` avec le
participant. La page ne transmet aucun rapport. La fiche de recette expire
après quatorze jours et peut être effacée avec les données du site.

| Indicateur | Définition |
| --- | --- |
| Cohorte | Taille par semaine civile d’arrivée, groupe et calendrier avec ou sans match affichable |
| Éligibilité et exposition | Simulation sauvegardée suivie d’une ouverture de Mes simulations, puis proposition affichée dans le groupe qui y a accès |
| Intention | Clic vers la synchronisation ou vers la création du compte depuis Mes simulations après une simulation |
| Compte créé | Inscription achevée dans l’interface ou confirmation reçue sur le même appareil |
| Retour utile J7 | Analyse ouverte ou résultats consultés volontairement le septième jour civil après l’arrivée, en heure de Paris |

Pour chaque cohorte, publier les effectifs et les dénominateurs. Attendre J7
avant d’inclure un participant dans le taux de retour. Séparer les retours
inobservables (autre appareil, données effacées, relevé non fourni) des
absences de retour. Avec peu de participants, relever sur téléphone le premier
geste, la compréhension de la copie privée et la capacité à rester invité.
Aucune donnée de rétention n’est disponible au jour du déploiement.

## Mesure du parcours de simulation

Recueillir l’accord avant de remettre un lien d’étude. Chaque étape est
enregistrée une seule fois par navigateur pendant la période d’étude.

| Champ local | Déclencheur |
| --- | --- |
| `primaryAction` | Clic sur « Voir les matchs et leurs analyses » |
| `analysis` | Ouverture effective d’une fiche de match |
| `simulationStarted` | Première sélection ajoutée ou ticket chargé avec des sélections |
| `simulationCompleted` | Simulation invitée acceptée ou ticket intégralement confirmé par le serveur |
| `report` | Ouverture du bilan public, y compris par lien direct |
| `created` | Inscription par email achevée ou confirmation reçue sur le même appareil, hors OAuth |
| `returned` | Nouveau chargement du site à partir du lendemain civil de l’arrivée, en heure de Paris |

Ces indicateurs sont des booléens par étape. Aucun identifiant, contenu de
ticket, montant ou URL consultée n’est enregistré. Rien n’est envoyé à un
service de mesure. Le relevé volontaire ne permet pas d’estimer une rétention
globale du site.
