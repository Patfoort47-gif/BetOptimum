# Journal des sélections PronoSafe

Le pipeline conserve un fichier JSON par rencontre dans ce répertoire, à côté des jeux de
données publics. Le journal complet reste hors de l’artefact Pages. Le calendrier contient
la sélection figée et l’empreinte de son instantané.

Les workflows calendrier et résultats utilisent le même groupe de concurrence que Pages. Les
instantanés et les événements de calendrier sont versionnés avec les données générées. Une
exécution Pages réussie ajoute un reçu pour chaque sélection présente dans son calendrier.
Le reçu conserve l’heure UTC de confirmation par le workflow. Elle borne l’heure de mise en
ligne par le haut et peut donc sous-estimer l’antériorité. L’empreinte est SHA-256 du JSON de
l’instantané. Chaque événement inclut l’empreinte de son prédécesseur. Git conserve les versions
livrées et permet de relever une réécriture complète du journal. Un reçu manquant demeure
non confirmé. Si le reçu initial ne peut être versionné, un déploiement ultérieur peut établir
sa propre confirmation, avec son heure réelle. Les heures de disponibilité de l’historique
sont des observations de collecte, pas les heures de première diffusion des fournisseurs.

Un horaire ESPN modifié, un report, une annulation ou une reprise sont inscrits en événements.
La vérification retient la plus ancienne échéance connue, hors placeholder d’un report,
ce qui évite de certifier rétroactivement une sélection grâce à une date reportée. Un changement
d’identifiant ESPN nécessite un rapprochement documenté. La preuve porte sur les horaires connus
du pipeline et la publication du fichier calendrier, y compris si l’affichage est filtré.

`node scripts/prediction-audit-cli.mjs report` lit les archives en place et restitue également
les sélections encore en calendrier. Le rapport distingue une capture historique antérieure
d’après les dates archivées, une chronologie ancienne non démontrable et les confirmations
Pages du nouveau journal. Les dates héritées ne prouvent pas à elles seules la mise en ligne.
Les anciennes sélections sans trace complète ne sont pas recalculées en utilisant des données
collectées depuis. La reproductibilité d’un instantané complet utilise la révision Git conservée
avec les entrées, la version du modèle et l’heure de capture.

`node scripts/prediction-audit-cli.mjs correct <id> "<motif>" "<rectification>"` ajoute une
rectification datée de l’heure de la commande. La sélection publiée et le bilan restent
inchangés. Pour versionner cette rectification, inclure le fichier de la rencontre dans le
prochain commit et synchroniser avec main avant intégration.

Les prochains passages des pipelines figent aussi les sélections héritées encore actives.
Leur date d’inscription au journal documente uniquement cette reprise. Les sélections déjà
réglées restent dans l’archive existante. Aucune migration SQL ni réécriture de l’archive
n’est requise.

La préparation Pages retire de l’artefact les nouveaux instantanés encore sans reçu si le
coup d’envoi est atteint ou si la rencontre est reportée. Si une mise en ligne prend du
retard après la préparation, le rapport signale l’antériorité comme non démontrée. Seules
les nouvelles sélections confirmées entrent dans le bilan une fois réglées.

Pour rejouer un calcul, exécuter `node scripts/prediction-audit-cli.mjs replay <chemin-json>`
depuis la révision Git de l’instantané, en indiquant le chemin du journal à vérifier. La
commande compare le choix, les paramètres et l’ensemble des probabilités. Les données de
test servant à vérifier le rejeu sont extraites d’un commit historique et les horodatages
simulés restent dans les tests.

Le journal couvre la sélection par rencontre publiée dans le calendrier. Les analyses de
marché, les conseils dynamiques et les cotes utilisables dans le ticket continuent d’évoluer
avec le flux courant. La sélection figée affiche sa cote de capture à côté de la cote actuelle
lorsqu’elle reste disponible.
