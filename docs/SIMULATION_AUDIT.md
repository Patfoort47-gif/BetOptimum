# PronoSafe · Audit du générateur et des simulations

## Générateur

Le parcours commence avec le profil Équilibré, une cote cible de 3,00, une limite de trois matchs et la période du calendrier. La composition prépare un ticket modifiable. La mise intervient ensuite et une confirmation protège les sélections déjà présentes.

Les matchs commencés, en direct, terminés ou annulés sont exclus. Les filtres de compétition et de favoris s’appliquent à la période choisie. Le moteur prend la recommandation de probabilité maximale parmi les cotes bookmaker strictement supérieures à 1,15, couvertes par au moins dix bookmakers distincts. Il applique ensuite les seuils du profil à cette recommandation. Si elle échoue, le match est écarté même si un autre marché aurait passé les seuils.

| Profil | Probabilité minimale par choix | Cote maximale par choix | Poids du risque | Poids de l’espérance positive |
|---|---:|---:|---:|---:|
| Probabilité plus élevée | 50 % | 2,50 | 1,15 | 0,05 |
| Équilibré | 42 % | 5,00 | 0,75 | 0,15 |
| Audacieux | 28 % | 8,00 | 0,35 | 0,65 |

La recherche compare au moins deux sélections et va jusqu’au maximum demandé. Son score pénalise l’écart logarithmique à la cote cible, le passage sous la cible et une probabilité géométrique moyenne plus faible. Il valorise aussi l’espérance positive moyenne des sélections. Elle conserve jusqu’à 64 combinaisons partielles à chaque profondeur. Une cote différente de la cible est normale avec cette recherche pondérée et partielle.

L’interface expliquait auparavant la recherche comme une simple proximité de cote. Elle indique désormais le nombre de matchs admissibles et les seuils actifs, y compris si aucun combiné ne peut être généré. La limite choisie est restaurée quand l’offre s’élargit après un changement de filtre. Les profils et leurs calculs sont conservés.

## Estimation et règlement

- **Retour si tout gagne.** Mise fictive multipliée par la cote totale du combiné. En mode simple, le total additionne les retours des paris réglés séparément. En mode système, il additionne les retours de chaque sous-pari si tous gagnent. La mise système est répartie en parts égales avant arrondi à l’affichage.
- **Combiné sous hypothèse d’indépendance.** La probabilité que tous les choix gagnent vaut `∏ pᵢ`. Pour une mise `M`, l’espérance nette vaut `M × (∏ (pᵢ × coteᵢ + rᵢ) − 1)`, où `rᵢ` est la probabilité de remboursement fournie par le modèle, par exemple pour un nul sur une sélection « remboursé si nul ». Une perte rapporte zéro, un remboursement a un multiplicateur de 1. Les annulations de matchs et les arrondis de règlement sont hors du calcul d’espérance.
- **Dépendance.** Une seule sélection par match limite les recoupements. Des résultats de matchs distincts peuvent être liés, par exemple par les enjeux d’un classement. Sans distribution conjointe, le produit des probabilités peut surestimer ou sous-estimer la probabilité réelle. L’interface donne cette hypothèse à côté du montant estimé. Une ligne de système peut partager des sélections avec d’autres lignes.
- **Résultat net après règlement.** Le retour fictif réglé moins la mise fictive. Une annulation ou un remboursement sur nul neutralise la sélection à cote 1. Le combiné entièrement remboursé restitue sa mise. En système, chaque ligne peut revenir à sa mise, être gagnante ou être perdante. Un retour partiel peut laisser un net négatif. L’historique identifie les nuls remboursés, les matchs annulés et les systèmes remboursés en partie.

Cas de contrôle indépendant du calcul d’espérance. Pour 10 € fictifs, un choix à 2,00 avec 50 % de victoire et 25 % de remboursement, puis un choix à 2,50 avec 40 % de victoire, donne 20 % de chance que les deux gagnent. Le retour est de 50 € dans ce cas. Le premier choix remboursé et le second gagnant arrive dans 10 % des cas et retourne 25 €. L’espérance nette est de 2,50 €.

## Sauvegarde et comptes

- **Brouillon.** La session conserve pendant 24 h au maximum les sélections, leurs cotes de référence, le mode et la formule. À la restauration, les cotes sont revérifiées et les sélections indisponibles sont signalées. La mise est choisie à nouveau. Le format partagé reste limité à 30 choix.
- **Portefeuille invité.** Le navigateur démarre à 1 000 € fictifs, vérifie la mise, le coup d’envoi, la cote actuelle et l’unicité des matchs avant débit. Le solde et l’historique sont enregistrés ensemble dans le stockage local. Une indisponibilité du stockage est signalée lors de la simulation. Le règlement est idempotent et exige désormais l’identifiant exact du match. Auparavant, une autre rencontre des mêmes équipes pouvait régler le ticket. Un match annulé issu du calendrier peut également parvenir au règlement sans être marqué terminé.
- **Compte.** La copie privée du compte est chargée à part du portefeuille du navigateur. La connexion et la déconnexion préservent la simulation locale. Depuis Mes simulations, le remplacement d’une copie existante demande confirmation. Le parcours de synchronisation invité peut créer la première copie du compte. Les paris certifiés continuent d’utiliser les écritures et le solde serveur. Une copie invitée ne produit ni solde certifié, ni statistiques publiques, ni points, ni XP.
- **Limites de la sauvegarde.** La copie est un instantané. Le stockage du navigateur et l’état privé du compte conservent leur modèle de dernière écriture en cas de modifications simultanées depuis plusieurs onglets ou appareils. Il n’y a pas de fusion des portefeuilles. Les anciens tickets déjà réglés ne sont pas recalculés. Si un résultat invité n’est pas publié avec l’identifiant ESPN attendu, le ticket reste en attente.

## Vérification

Les tests couvrent les restrictions du générateur, les formats du brouillon, l’espérance avec et sans remboursement, le refus d’une estimation avec doublon ou données manquantes, les remboursements système et le règlement par identifiant. La préparation statique Pages et le contrôle des migrations passent localement. Aucune publication effectuée.

Chromium, 360 px et 1 280 px, avec un calendrier fictif servi localement. Composition, affichage de l’hypothèse, mise fictive, débit de 20 €, consultation dans Mes simulations et conservation après rechargement. Avec un compte simulé, le solde de la copie du compte est distinct du solde local, le remplacement peut être refusé, et la déconnexion conserve le portefeuille local. Le test de compte simule le client Supabase et ne valide pas un aller-retour entre deux appareils.

Suite du lot initial : 542 tests réussis, aucun échec. La recette de compte ci-dessus porte sur ce lot.
