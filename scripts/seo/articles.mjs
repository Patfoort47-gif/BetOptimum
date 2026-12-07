const entries = [
  [
    'fonctionnement-pronostic-football',
    'Comment fonctionne un pronostic football ?',
    'Suivez le chemin qui mène des scores passés à une estimation avant le coup d’envoi.',
    [
      'Définir l’événement',
      'Commencez par écrire la question. « L’équipe gagne-t-elle à la fin du temps réglementaire ? » et « Se qualifie-t-elle ? » aboutissent à deux résultats différents si le match va aux tirs au but. Fixez la règle de règlement avant de regarder les chiffres.'
    ],
    [
      'Évaluer la prévision',
      'Notez les données disponibles, l’heure du calcul et la probabilité. Après le match, comparez le score observé à la règle fixée. Pour juger la méthode, répétez cette opération sur une série de rencontres comparables.'
    ],
    '/methodologie/'
  ],
  [
    'calcul-probabilite-victoire',
    'Comment calculer une probabilité de victoire ?',
    'Calculez une probabilité de victoire en additionnant les scores favorables dans une grille.',
    [
      'Construire une grille',
      'Estimez séparément la distribution du nombre de buts des deux équipes. Sous l’hypothèse d’indépendance, multipliez la chance de marquer deux buts à domicile par celle d’en marquer un à l’extérieur pour obtenir la probabilité du score 2–1.'
    ],
    [
      'Regrouper les scores',
      'Pour la victoire à domicile, additionnez les cases où le premier score dépasse le second. Pour le nul, additionnez la diagonale. Vérifiez que la grille couvre presque toute la masse et que les trois probabilités totalisent 100 %, aux arrondis près.'
    ],
    '/probabilites-football/'
  ],
  [
    'modele-de-poisson-football',
    'Comment fonctionne le modèle de Poisson au football ?',
    'Découvrez comment une moyenne de buts se transforme en probabilités de scores.',
    [
      'Partir d’une moyenne',
      'Le paramètre λ représente le nombre de buts moyen attendu. Si λ vaut 1, la probabilité de zéro but vaut exp(−1), soit environ 37 %. La formule générale est exp(−λ) × λᵏ / k!, où k désigne le nombre de buts.'
    ],
    [
      'Interpréter les écarts',
      'Pour une prévision, les deux moyennes dépendent des résultats disponibles avant le match. Une moyenne fiable exige des adversaires et des contextes comparables. Une expulsion ou une équipe qui change de stratégie après avoir marqué peut créer des dépendances entre les deux scores.'
    ],
    '/methodologie/'
  ],
  [
    'analyser-match-football',
    'Comment analyser un match de football ?',
    'Construisez une analyse à partir de la compétition, des résultats récents et du lieu.',
    [
      'Comparer des séries cohérentes',
      'Relevez le lieu, les adversaires et les dates des cinq dernières rencontres. Séparez les scores à domicile et à l’extérieur. Quand deux équipes ont joué des adversaires de niveaux très différents, comparez leurs moyennes avec prudence.'
    ],
    [
      'Écrire une conclusion contrôlable',
      'Indiquez les données observées, les hypothèses et la date de la prévision. Signalez une confrontation directe seulement si elle figure dans une source vérifiable et date d’avant le match étudié. Ajoutez le résultat après le coup de sifflet final.'
    ],
    '/analyses/'
  ],
  [
    'calcul-roi',
    'Comment calculer un ROI simulé ?',
    'Calculez le rendement d’une série de tickets en rapportant le bénéfice aux mises.',
    [
      'Additionner mises et retours',
      'Avec deux mises fictives de 10 €, l’une gagnante à 2,50 et l’autre perdante, le retour total atteint 25 €. Le bénéfice net est de 5 € et le ROI de 25 %, soit 5 divisé par 20. Une différence de prix change le rendement même si le nombre de victoires reste identique.'
    ],
    [
      'Préciser le périmètre',
      'Indiquez les dates, le nombre de tickets réglés, l’origine des cotes et le traitement des remboursements. Sur deux tickets, un seul résultat déplace fortement le ROI. Le bilan PronoSafe documente aussi la règle de mise utilisée.'
    ],
    '/performances/'
  ],
  [
    'interpreter-cote',
    'Comment interpréter une cote décimale ?',
    'Distinguez le montant retourné d’une probabilité implicite calculée à partir du prix.',
    [
      'Calculer le retour',
      'Une cote de 1,80 multiplie la mise totale si le ticket gagne. Pour 10 € fictifs, le retour est de 18 € et le bénéfice de 8 €. En cas de perte, la mise est déduite dans son intégralité selon la règle du marché.'
    ],
    [
      'Faire le lien avec la probabilité',
      'L’inverse de 1,80 donne environ 55,6 %, le seuil d’équilibre à ce prix dans un modèle simple. Sur le 1N2, la somme des inverses dépasse souvent 100 %. Regardez l’ensemble des prix, leur date et les règles de règlement.'
    ],
    '/comparateur-cotes/'
  ],
  [
    'bankroll-virtuelle',
    'Comment fonctionne une bankroll virtuelle ?',
    'Suivez une mise fictive depuis la confirmation du ticket jusqu’à son règlement.',
    [
      'Suivre le solde disponible',
      'Le solde disponible diminue au placement d’un ticket, même si le match est à venir. À son règlement, un ticket gagnant crédite le retour qui inclut la mise. Un remboursement recrédite la mise selon les règles de la simulation.'
    ],
    [
      'Comparer deux périodes',
      'Séparez le résultat des tickets réglés, les engagements en cours et les éventuels mouvements de capital. Une variation du solde disponible peut venir d’une mise encore ouverte. Pour comparer des périodes, utilisez des conventions de règlement et des dates homogènes.'
    ],
    '/simulateur-bankroll/'
  ],
  [
    'statistiques-equipe',
    'Comment analyser les statistiques d’une équipe ?',
    'Lisez les buts marqués et encaissés en tenant compte des lieux et des adversaires.',
    [
      'Repartir des résultats',
      'Calculez une moyenne par match, puis vérifiez les scores qui la composent. Un score exceptionnel peut tirer vers le haut l’attaque moyenne d’une équipe. Comparez au besoin la médiane des buts pour voir si le match typique raconte la même histoire.'
    ],
    [
      'Préciser le contexte',
      'Séparez domicile et extérieur et indiquez le nombre de matchs dans chaque groupe. Comparez des séries de la même compétition ou indiquez la différence de niveau. Les effectifs et les calendriers changent entre deux saisons.'
    ],
    '/statistiques-football/'
  ],
  [
    'variance-pronostics',
    'Qu’est-ce que la variance des pronostics ?',
    'Comprenez pourquoi des séries comparables peuvent donner des rendements très différents.',
    [
      'Observer la dispersion',
      'Deux séries avec la même probabilité moyenne peuvent présenter des résultats différents. La variance décrit cette dispersion autour d’une moyenne. Dans une simulation, des cotes élevées avec des victoires rares rendent souvent les retours plus irréguliers.'
    ],
    [
      'Garder les séries complètes',
      'Définissez la période d’observation avant de regarder les résultats. Indiquez le nombre de matchs et les mises. En comparant la dispersion, gardez ensemble des rencontres liées par une même journée ou un même résultat, comme deux sélections sur le même match.'
    ],
    '/performances/'
  ],
  [
    'probabilite-60-pour-cent',
    'Comment interpréter une probabilité de 60 % ?',
    'Reliez une probabilité estimée à une fréquence mesurée sur un groupe de prévisions.',
    [
      'Raisonner sur une série',
      'Regroupez les événements prédits autour de 60 %. Sur cent événements comparables, un modèle calibré donne une fréquence observée proche de 60 % à long terme. Sur dix cas, le hasard peut produire de grands écarts.'
    ],
    [
      'Vérifier la calibration',
      'Affichez la fréquence prédite moyenne, la fréquence mesurée et le nombre d’événements du groupe. Examinez aussi d’autres tranches. Un modèle peut être calibré autour de 60 % et surestimer les événements annoncés autour de 80 %.'
    ],
    '/probabilites-football/'
  ],
  [
    'pronostic-incorrect',
    'Pourquoi un pronostic peut-il être incorrect ?',
    'Distinguez l’incertitude d’un match des erreurs répétées d’un modèle.',
    [
      'Examiner les issues possibles',
      'Une victoire modélisée à 65 % laisse 35 % aux autres résultats. Un nul observé peut donc correspondre à un événement prévu par le modèle. Vérifiez d’abord l’événement prédit et le score retenu, notamment après une prolongation.'
    ],
    [
      'Chercher un biais récurrent',
      'Une succession de prévisions trop optimistes à domicile peut signaler un biais. Examinez le volume, les adversaires, le lieu réel du match et les données de départ. Testez chaque correction sur des matchs postérieurs au jeu utilisé pour la choisir.'
    ],
    '/methodologie/'
  ],
  [
    'fiabilite-modele-statistique',
    'Comment mesurer la fiabilité d’un modèle statistique ?',
    'Évaluez un modèle avec des prévisions datées, la calibration et le score de Brier.',
    [
      'Séparer estimation et évaluation',
      'Conservez toutes les probabilités avant coup d’envoi et comparez-les ensuite aux résultats. Séparez chronologiquement les matchs qui servent à choisir le modèle des matchs qui servent à l’évaluer. Publiez le nombre de rencontres et les règles d’exclusion.'
    ],
    [
      'Calculer une erreur probabiliste',
      'Pour un événement binaire, le score de Brier est la moyenne des écarts au carré entre probabilité et résultat, codé 0 ou 1. Une prévision de 60 % pour un événement réalisé contribue 0,16. Comparez le score à une référence stable et vérifiez la calibration par tranche.'
    ],
    '/performances/'
  ]
];

const destinations = {
  '/methodologie/': 'Méthodologie PronoSafe',
  '/probabilites-football/': 'Probabilités football',
  '/analyses/': 'Analyses de matchs',
  '/performances/': 'Performances du modèle',
  '/comparateur-cotes/': 'Comparer les cotes',
  '/simulateur-bankroll/': 'Simulateur de bankroll',
  '/statistiques-football/': 'Statistiques football'
};

export const articles = entries.map(([key, title, description, first, second, path]) => ({
  key,
  title,
  description,
  sections: [first, second],
  related: [
    [path, destinations[path]],
    ['/conseils/', 'Tous les conseils']
  ]
}));
