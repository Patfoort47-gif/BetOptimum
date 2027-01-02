# BET-105 · Dates et seuils

Toutes les dates publiques sont rendues en Europe/Paris ; l’heure de téléchargement du navigateur n’est jamais utilisée comme fraîcheur de source.

- Calendrier : ancien après 26 h ; génération du flux distincte des dates de cotes.
- Scores consolidés : actualisation en retard après 90 min ; date inconnue si scoresUpdatedAt est absent.
- Cotes (BET-476) : validité glissante de 48 h à partir du relevé fournisseur le plus ancien de la moyenne. À 48 h exactement, la cote expire. Date absente, invalide ou future : offre indisponible. La tolérance de 45 min après 6 h ou 18 h à Paris ne concerne que le rattrapage des collectes. La fraîcheur du calendrier reste signalée séparément.
- Direct : affichage du temps depuis la réponse ESPN ; rafraîchissement habituel 20 s, échec explicite.
- Offres bookmaker : date fournisseur propre au marché conservée en cache. Une offre sans métadonnée reste de date inconnue, même si le flux global est récent.

Le bouton Actualiser relit le JSON publié ; il ne contacte jamais un fournisseur payant. Les incidents de collecte (quota, clés GitHub Actions, erreur du fournisseur) doivent être diagnostiqués dans le workflow : aucun secret ni journal fournisseur brut n’est publié côté navigateur.

## BET-361 : rattrapage et suivi des cotes

Les créneaux de référence restent 6 h et 18 h Paris. Un contrôle horaire léger (`27 * * * *`) relit les dates du calendrier et des cotes. Il rattrape un créneau absent ou une collecte retardée dès que le journal de quota permet une réservation : deux tentatives par 24 h, espacées de 12 h. Chaque tentative interroge le catalogue PropLine et les compétitions couvertes ayant des matchs à venir. Il ne force jamais le quota et ne relance pas un calendrier à jour. Les briefings ne sont pas envoyés par ce contrôle horaire ; une collecte manuelle ne les envoie pas non plus par défaut.

Le flux publie `oddsHealth` : date de contrôle, état fresh/cache/delayed/partial/unavailable, raison collecte/cache-quota et couverture des matchs à venir et du jour avec au moins une cote admissible. Un flux récemment généré ne rend pas les anciennes cotes fraîches et un jour sans cote réelle ne produit plus un statut fournisseur vert. Le résumé Actions conserve les dates, la couverture et les échecs, sans secret ni réponse fournisseur brute.

Des prix réels admissibles restent visibles même si le modèle n’a pas assez de données pour calculer une probabilité. Ils ne deviennent pas des recommandations ni des paris sélectionnables sans probabilité. Les cotes estimées, le minimum de dix bookmakers et les expirations existantes restent inchangés.

Diagnostic : consulter le résumé du workflow Actualiser les matchs et `data/fixtures.json` (oddsRefreshedAt, oddsHealth, coverage, failures). Pour un rattrapage manuel, lancer update-fixtures sans forçage et avec notify_after_update=false ; vérifier la réservation puis la couverture réelle publiée. Un défaut de couverture ou un refus du fournisseur nécessite une intervention distincte et ne justifie jamais de fabriquer des prix.

## Règlement de l’historique des pronostics

Les collectes ESPN de scores et de calendrier alimentent le même registre,
`data/fixtures.json` → `settlements`. Une réponse absente laisse les observations
précédentes en place. Le registre conserve les matchs hors de la fenêtre de
collecte. Une observation modifiée ajoute à `resultHistory` la date UTC de
collecte, l’état précédent et le nouvel état. La date de collecte indique quand
PronoSafe a constaté le changement. Un score provisoire ne règle aucune sélection.
Un match reporté ou suspendu reste en attente. Un match annulé ou abandonné
entraîne la restitution de la mise.

L’archive `data/predictions-history.json` garde la sélection, la cote, la
probabilité et la provenance figées. Une révision conserve le précédent verdict
et score dans `settlementHistory`, avec la date UTC et la référence
`providerRevision` vers l’observation ESPN. Les deux fichiers admettent les
anciennes lignes sans ces champs. Un résultat historique est révisé après une
nouvelle observation de son identifiant ESPN. Dans les anciens tickets sans
identifiant, le rapprochement exige une seule rencontre avec les mêmes équipes,
dans le même ordre, la même compétition et à la même date. Un identifiant
existant reste prioritaire, même si les noms ont changé.

| Marchés | Règle de règlement |
|---|---|
| Cinq historiques : `home`, `draw`, `away`, `over`, `btts` | Convention historique conservée sur le score final ESPN, y compris si ESPN y inclut la prolongation. |
| Autres totaux match et équipe, BTTS Non, doubles chances | Comparaison stricte à la demi-ligne pour les totaux, résultat à 90 minutes pour les doubles chances et buts des deux équipes pour BTTS Non. |
| Domicile ou extérieur remboursé si nul | Mise rendue en cas de nul à 90 minutes. |
| Score exact, handicap européen à trois issues, marge | Score exact, issue après application du handicap, ou écart de buts demandé à 90 minutes. |
| Composites | Les deux conditions doivent être gagnantes sur le score à 90 minutes. |
| Première mi-temps | Score H1 ESPN vérifié, lié au match et compatible avec son score final. |

Quand le temps réglementaire est requis après prolongation ou tirs au but, le
règlement attend un score à 90 minutes vérifiable. Les clés inconnues restent
en attente. Les scores administratifs par forfait demandent une vérification.
Le ROI public reste le profit net divisé par les mises des gains et pertes.
Les annulations et remboursements figurent dans le journal avec zéro profit
et une restitution intégrale quand la mise est calculable.

La collecte des scores vérifie automatiquement les quatre dernières dates UTC.
Pour une correction plus ancienne, exécuter localement dans une copie à jour
`PROPLINE_H1_ENABLED=true node scripts/update-results.mjs AAAA-MM-JJ` avec la date
ESPN à contrôler. Plusieurs dates peuvent être fournies, notamment les dates
initiale et reprogrammée. Examiner les changements des deux fichiers JSON et
leurs révisions avant toute publication. La commande seule ne publie aucun
fichier et ne lance aucune synchronisation Supabase. Une nouvelle exécution
sans nouvelle observation effective ne duplique ni la décision ni les mises.
La récupération dépend de la disponibilité de la rencontre dans ESPN. Le
règlement certifié existant traite les paris en attente ; un règlement certifié
déjà payé requiert une procédure serveur distincte.
## Contrôle avant publication

La collecte des calendriers et des scores ESPN exige une réponse valide pour chaque compétition et chaque date demandées. Un tableau d’événements vide correspond à une collecte réussie sans événement. Un échec HTTP, un délai dépassé ou un tableau absent arrête le workflow et laisse la dernière version publique en place. La date de collecte des scores avance après une collecte complète, même sans nouveau résultat. La collecte du calendrier conserve cette date et fusionne les résultats précédents par identifiant de match.

Les réponses PropLine sans offre et les échecs fournisseur ont des libellés différents. La couverture des compétitions non disponibles est détaillée séparément dans le résumé Actions. Les dates affichées sont celles des collectes et vieillissent aussi lorsque le JSON relu est identique. Un calendrier ancien en cache ne peut lire les offres journalières d’une autre génération.

Les workflows de collecte, de synchronisation manuelle du Club et de clôture partagent le même groupe de concurrence, car ils peuvent écrire dans les mêmes tables. La préparation Pages vérifie les identifiants, les résultats terminés et le rattachement des fichiers d’offres à la même génération de calendrier. Les workflows de collecte valident l’artefact, synchronisent Supabase, puis publient la révision Git et Pages. Ces opérations utilisent des services distincts. En cas d’interruption après une écriture Supabase ou après le push Git, vérifier l’étape en échec avant de relancer la collecte correspondante. Le règlement d’un pari déjà traité ne crédite pas de nouveau la bankroll.
