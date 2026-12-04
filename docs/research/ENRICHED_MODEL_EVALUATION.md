# Évaluation d’un modèle enrichi (BET-439)

Le script compare la distribution de scores utilisée par PronoSafe et des variantes qui ajoutent l’historique à domicile et à l’extérieur, les confrontations directes, les xG observés et les absences confirmées. Il lit des archives, calcule les scores de probabilité du 1N2 et écrit un rapport JSON. Les pronostics du site continuent d’utiliser les paramètres de production.

## Données

- L’extracteur retient un snapshot produit au moins une heure avant le coup d’envoi et publié dans Git avant le match. Les résultats d’autres rencontres deviennent utilisables après leur publication attestée. Les coupes sont exclues de l’évaluation.
- L’historique à domicile et à l’extérieur utilise les résultats publiés et la forme déjà présente dans le snapshot. Il faut au moins deux scores par équipe dans la configuration pertinente. Les confrontations demandent au moins deux rencontres avec le même domicile.
- Le fichier facultatif de signaux est indexé par identifiant de match ESPN. Les deux valeurs sont nécessaires. Pour les xG, la date d’observation se situe après le début du match historique et avant le snapshot évalué. Les équipes doivent avoir chacune au moins trois observations issues d’une même source. Pour les absences, les valeurs sont des nombres de joueurs confirmés absents avant le snapshot, par équipe. Le poids testé par absence est une hypothèse de recherche.
- Les signaux facultatifs demandent une source et un horodatage réel de disponibilité. Les archives actuelles ne fournissent pas de série suffisamment renseignée pour mesurer l’effet des xG ou des absences.

Format du fichier facultatif, avec des valeurs fictives :

```json
{
  "xg": {
    "espn-100": { "home": 1.4, "away": 0.8, "source": "Fournisseur xG", "availableAt": "2026-11-18T21:15:00Z" }
  },
  "absences": {
    "espn-101": { "home": 2, "away": 1, "source": "Fournisseur des absences", "availableAt": "2026-11-21T09:00:00Z" }
  }
}
```

## Exécution

```sh
python3 scripts/extract-prediction-history.py /tmp/pronosafe-snapshots.json 0c0f0ea
node scripts/evaluate-enriched-model.mjs /tmp/pronosafe-snapshots.json
```

Le script réserve les dernières dates au test. Il choisit le candidat sur la moyenne des Brier de validation du 1N2 (divisé par trois), du plus de 2,5 buts et du BTTS. Il rapporte les trois Brier du test, ainsi que la perte logarithmique et l’erreur de calibration du 1N2. Les métriques baissent quand la performance s’améliore. Le rapport donne aussi la couverture de chaque signal.

## Premier essai de l’historique domicile/extérieur

Sur les 161 matchs de validation à partir du 6 novembre 2026, le Brier du 1N2 est de 0,59816 pour la référence et de 0,60055 avec l’historique domicile/extérieur. Cet historique est exploitable pour 102 matchs de validation et 95 des 126 matchs du test. La référence est retenue par le critère annoncé. Son Brier sur le test à partir du 23 novembre est de 0,63574.

Aucune confrontation ne remplit le minimum de deux rencontres dans les archives évaluées. Les xG et les absences ne disposent pas de série horodatée dans ces snapshots. Leur effet reste à mesurer sur des données réellement disponibles avant le pronostic.

## Forces offensives et défensives ajustées aux adversaires

La variante estime une force d’attaque et une faiblesse défensive par club. Les buts attendus combinent la moyenne domicile ou extérieur de la compétition, l’attaque du club et la défense de l’adversaire. Les résultats des 240 jours précédents sont pondérés avec une demi-vie de 60 jours. Les forces sont régularisées vers la moyenne et le modèle exige au moins 20 matchs de la compétition et trois matchs pour chaque club. Quand ces données manquent, la prévision de référence est utilisée.

Les variantes testées mélangent l’estimation ajustée à 50 % avec la référence, la remplacent entièrement ou ajoutent des xG avant match à la variante ajustée. Le choix sur les 161 matchs de validation est le mélange à 50 %. L’estimation ajustée couvre 62 matchs en validation et 69 des 126 matchs du test. La variante xG n’est pas évaluée sur les données réelles faute de séries horodatées.

| Score sur les 126 matchs du test | Référence | Mélange à 50 % |
| --- | ---: | ---: |
| Brier 1N2 | 0,63574 | 0,62985 |
| Brier plus de 2,5 buts | 0,23923 | 0,24120 |
| Brier BTTS | 0,27078 | 0,26852 |
| Erreur de calibration 1N2 | 0,03954 | 0,06585 |

Les résultats sont mixtes. Les chiffres couvrent aussi les matchs sans estimation ajustée, pour lesquels les variantes utilisent la référence. Le calcul du site reste inchangé pendant la recherche.

## Évaluation par sélection cotée

Le rapport JSON `quotedMarkets` détaille les sélections proposées dans les snapshots de validation et de test. Il affiche la cote moyenne, le nombre de cotes admissibles, de résultats évalués et de remboursements, ainsi que le Brier du candidat et de la référence. L’admissibilité est vérifiée à la date du pronostic, avec le seuil usuel de dix bookmakers et l’expiration applicable aux marchés étendus. Les sélections remboursées si nul sont évaluées en probabilité conditionnelle, en excluant les nuls. Les marchés de mi-temps demandent un modèle et des scores à la pause. Pour les choix manuels, les probabilités calculées ici servent à la recherche.

Le choix du candidat conserve le critère annoncé sur le 1N2, le plus de 2,5 buts et le BTTS. Cette règle évite qu’une famille comportant de nombreuses sélections corrélées, comme le score exact, domine le classement.

Les 126 matchs de test contiennent 160 sélections avec des prix réels enregistrés sur au moins un snapshot. Parmi elles, 53 ont au moins une cote admissible et un résultat évalué, dont 25 scores exacts et 18 totaux. Aucune des 39 sélections de handicap européen ni des 10 sélections de marge de victoire ne disposait d’une cote admissible dans ce test. Ces sélections restent visibles dans le rapport avec un motif d’exclusion et sans score de Brier.

| Sélection | Résultats évalués | Brier référence | Brier candidat |
| --- | ---: | ---: | ---: |
| Double chance 1N | 108 | 0,21251 | 0,20914 |
| Domicile remboursé si nul | 87 | 0,23293 | 0,22720 |
| Score exact 1–0 | 99 | 0,07816 | 0,07794 |
| Plus de 4,5 buts | 99 | 0,14802 | 0,14803 |

## Enregistrement parallèle en production

Après chaque actualisation réussie du calendrier, le workflow enregistre les cotes admissibles et les prévisions des deux modèles pour les matchs dont le coup d’envoi est encore à venir. L’artefact Actions `model-shadow-<run>-<attempt>` contient l’heure de capture, l’identifiant du match, l’heure prévue du coup d’envoi et les probabilités par sélection. Le candidat reprend la prévision de référence lorsque l’historique ne permet pas l’ajustement. Le champ `adjusted` identifie les matchs effectivement ajustés.

Les artefacts sont demandés avec une rétention de 90 jours, dans la limite de la politique du dépôt. L’enregistrement utilise le calendrier produit et les archives Git. Il ne fait aucun appel supplémentaire aux fournisseurs de cotes et ne publie aucune nouvelle page du site.

Pour comparer les lots déjà réglés, télécharger les fichiers `model-shadow.json` depuis les exécutions Actions et les donner au script avec une extraction récente des résultats :

```sh
python3 scripts/extract-prediction-history.py /tmp/model-history.json
node scripts/score-shadow-model.mjs /tmp/model-history.json /tmp/lot1/model-shadow.json /tmp/lot2/model-shadow.json
```

Le rapport retient, par match et par sélection, la dernière prévision disponible au moins une heure avant le coup d’envoi et indique le Brier de chaque modèle, les remboursements et le nombre de matchs effectivement ajustés. Pour les matchs avec prolongation, le score réglementaire est indispensable.

## Bilan hebdomadaire automatique (BET-440)

Le workflow **Bilan hebdomadaire des modèles** s’exécute le lundi à 07 h 15 UTC. Un lancement manuel produit le même bilan pour les sept dernières journées révolues en heure de Paris. Il télécharge les archives de prévisions récentes, les rapproche des résultats officiels archivés et publie le résumé dans GitHub Actions, avec les fichiers Markdown et JSON en artefact.

Le résumé affiche le 1N2, le plus de 2,5 buts et le BTTS, puis le détail des sélections évaluées. Le 1N2 exige les trois cotes admissibles dans un même snapshot. L’erreur de calibration utilise dix tranches de probabilités. Le rapport indique le nombre de sélections réglées, remboursées et réellement ajustées. Avec un échantillon vide, les métriques restent indisponibles. Le bilan ne modifie aucun pronostic du site.

## Archive des xG observés (BET-441)

La collecte du calendrier récupère les xG par paire domicile et extérieur sur les matchs terminés, auprès de Sportmonks puis de PitchAPI quand la première source ne fournit pas de paire. Les déploiements de Pages republient le dernier fichier préparé avec le calendrier. Une indisponibilité temporaire conserve les observations encore pertinentes pour les matchs du flux.

Chaque collecte écrit un artefact `model-xg-<run>-<attempt>` avec les nouvelles observations, leur source et leur horodatage réel de récupération. La couverture est indiquée par compétition dans le résumé GitHub Actions. Les valeurs d’un match avec prolongation peuvent rester visibles sur sa fiche, mais sont écartées de l’archive de recherche, car elles peuvent dépasser le temps réglementaire. Les observations reprises du cache ne sont pas ajoutées une seconde fois comme nouvelles mesures. Les artefacts sont demandés avec une rétention de 90 jours, dans la limite de la politique du dépôt.

Pour préparer les données du backtest, télécharger les fichiers `model-xg.json` et conserver la première observation valide de chaque match :

```sh
node scripts/merge-xg-observations.mjs /tmp/signaux-xg.json /tmp/lot1/model-xg.json /tmp/lot2/model-xg.json
node scripts/evaluate-enriched-model.mjs /tmp/pronosafe-snapshots.json /tmp/signaux-xg.json
```

Le backtest vérifie que les xG étaient disponibles avant la prévision étudiée. La date de collecte n’est jamais remplacée par la date du match. Cette archive sert à la recherche et ne change pas les probabilités calculées sur le site.
