export const guides = [
  [
    'pronostics-foot',
    'Comment lire un pronostic football',
    'Comment lire un pronostic football',
    'Vérifiez le marché, la date de la prévision et les données de forme avant d’interpréter un pronostic football.',
    [
      [
        'Lire les trois issues',
        'Le 1N2 décrit un résultat à la fin du temps réglementaire. 1 signifie victoire à domicile, N match nul et 2 victoire à l’extérieur. Comparez les trois probabilités avant de retenir un événement.'
      ],
      [
        'Vérifier la base du calcul',
        'Regardez la taille de l’échantillon et la date de capture. Une équipe qui vient de changer d’entraîneur ou qui joue sur terrain neutre peut s’écarter de son historique.'
      ],
      [
        'Relire une prévision après le match',
        'Dans une analyse archivée, relevez l’heure de capture de la prévision et le score final. Vérifiez que le score répond au marché choisi : un 1N2 porte sur le temps réglementaire. Pour évaluer la méthode, comparez ensuite plusieurs prévisions émises avant les matchs.'
      ]
    ]
  ],
  [
    'statistiques-football',
    'Statistiques football',
    'Statistiques football : comprendre les chiffres',
    'Interprétez les buts marqués, les buts encaissés et la forme à domicile ou à l’extérieur.',
    [
      [
        'Attaque et défense',
        'Divisez les buts marqués et encaissés par le nombre de rencontres observées. Indiquez ce dénominateur avec les moyennes : trois rencontres et trente rencontres donnent des niveaux de stabilité différents.'
      ],
      [
        'Domicile et extérieur',
        'Calculez les moyennes séparément selon le lieu. Une série à domicile contre des adversaires faibles ne permet pas à elle seule d’estimer une performance à l’extérieur. Vérifiez aussi la présence de terrains neutres.'
      ]
    ]
  ],
  [
    'probabilites-football',
    'Probabilités football et 1N2',
    'Probabilités d’un match de football',
    'Comprenez les probabilités 1N2, leur interprétation et les écarts avec les cotes.',
    [
      [
        'Interpréter 60 %',
        'Une estimation de 60 % décrit la fréquence attendue dans un grand ensemble de situations comparables. Sur dix cas, le nombre de victoires peut s’écarter de six, même avec un modèle bien calibré.'
      ],
      [
        'Comparer des événements compatibles',
        'Les probabilités de victoire à domicile, de nul et de victoire à l’extérieur totalisent 100 %, aux arrondis près. Un total supérieur à 2,5 buts peut coexister avec chacune de ces issues.'
      ]
    ]
  ],
  [
    'comparateur-cotes',
    'Comparateur de cotes football',
    'Comparer les cotes de football',
    'Comparez les cotes observées, leur heure de collecte et la probabilité implicite.',
    [
      [
        'Vérifier le marché et l’heure',
        'Comparez le même événement chez les différents bookmakers. Une cote pour une victoire à 90 minutes et une cote pour la qualification répondent à deux questions différentes. Vérifiez si les prix sont récents ou issus du cache.'
      ],
      [
        'Convertir une cote',
        'La probabilité implicite brute vaut 1 divisé par la cote décimale. Une cote de 2,50 correspond à 40 %. La somme des probabilités brutes du 1N2 peut dépasser 100 % à cause de la marge.'
      ]
    ]
  ],
  [
    'simulateur-bankroll',
    'Simulateur de bankroll virtuelle',
    'Simuler une bankroll virtuelle',
    'Testez la mise, le règlement et le suivi de tickets de football avec un capital fictif.',
    [
      [
        'Faire un premier essai',
        'Ouvrez l’application, choisissez un match et ajoutez une sélection au ticket. En mode invité, le capital de départ est de 1 000 € fictifs. L’appareil conserve la simulation localement.'
      ],
      [
        'Suivre un ticket jusqu’au résultat',
        'Depuis les matchs, ouvrez une rencontre et ajoutez une sélection disponible au ticket. Dans le ticket, choisissez une mise et validez en mode invité. Ouvrez ensuite « Mes simulations » pour distinguer les tickets en attente des tickets réglés. Si une mise fictive de 10 € perd, le solde reste inférieur de 10 € au solde de départ. Si la sélection est remboursée, les 10 € reviennent au solde. Les tickets invités restent dans le stockage local de ce navigateur. Effacer les données du site efface aussi cet historique local.'
      ],
      [
        'Lire la variation du solde',
        'La mise est débitée à la confirmation. Si la sélection gagne, le retour correspond à la mise multipliée par la cote. Avec une mise fictive de 10 € à 2,50, le retour est de 25 € et le bénéfice net de 15 €.'
      ]
    ]
  ],
  [
    'methodologie',
    'Modèle de Poisson et méthodologie',
    'Comment PronoSafe calcule ses probabilités',
    'Découvrez les données du modèle de Poisson, le calcul du 1N2 et ses limites.',
    [
      [
        'Données et paramètres',
        'ESPN fournit le calendrier et les scores. La forme récente vient de football-data.org, avec les historiques ESPN en repli. Le pipeline retient jusqu’à six matchs récents avec un score exploitable et exige au moins deux matchs par équipe. Pour chaque équipe, il fait la moyenne de ses buts marqués et des buts encaissés par son adversaire, multiplie par 1,08 à domicile ou 0,92 à l’extérieur, puis borne la moyenne entre 0,30 et 3,50 buts.'
      ],
      [
        'De la loi de Poisson aux probabilités 1N2',
        'Une loi de Poisson donne à chaque équipe la probabilité de marquer 0, 1, 2 buts et davantage. Le modèle suppose que les deux nombres de buts sont indépendants. Il multiplie les probabilités pour chaque score et normalise la grille. Le 1 additionne les victoires à domicile, le N les égalités, le 2 les victoires à l’extérieur. Leur somme vaut 100 % avant arrondi. La même grille donne les probabilités de totaux de buts et celles des deux équipes qui marquent.'
      ],
      [
        'Cotes et recommandations',
        'Les cotes réelles viennent de PropLine, de The Odds API pour les compétitions couvertes par ce fournisseur, ou du cache historique des offres. La recommandation retient la probabilité la plus élevée parmi les sélections admissibles, avec une cote réelle strictement supérieure à 1,15 et au moins dix bookmakers distincts sur la sélection. Une forte probabilité peut être associée à un rendement estimé faible.'
      ],
      [
        'Limites des estimations',
        'Quelques matchs de forme peuvent refléter des adversaires de niveaux différents. Les coefficients domicile et extérieur sont fixes. Les compositions, blessures, suspensions, conditions météo et xG ne font pas partie du calcul courant. La régularisation des moyennes de buts, la correction Dixon-Coles et le mélange avec le consensus 1N2 existent dans le code à titre expérimental. Leurs paramètres sont à zéro en production.'
      ],
      [
        'Actualisation des données',
        'Le calendrier et les cotes ont deux créneaux de référence, à 6 h et 18 h, heure de Paris, avec un contrôle horaire de rattrapage. La collecte des cotes dépend du quota et de la disponibilité du fournisseur. L’import des scores est programmé une fois par heure. Le pipeline peut actualiser le pronostic avant le coup d’envoi, puis reprend la sélection conservée.'
      ],
      [
        'Versions repérées dans le code',
        'Poisson audit v2 normalise la grille et distingue les cotes réelles des cotes estimées. Poisson value v3 sélectionne en tenant compte du rendement estimé et de la disponibilité des marchés. Poisson confidence v4, la version actuelle, privilégie la probabilité parmi les sélections admissibles à cote réelle. Des anciennes entrées n’ont pas de version enregistrée.'
      ],
      [
        'Suivre les résultats',
        'Le bilan public présente les gains et pertes à partir de l’archive des pronostics et de mises fictives. Les performances passées ne garantissent pas les résultats futurs.'
      ]
    ]
  ],
  [
    'faq',
    'Questions fréquentes sur les pronostics',
    'Questions fréquentes sur PronoSafe',
    'Retrouvez les réponses sur les comptes, les probabilités, les résultats et la simulation.',
    [
      [
        'Puis-je consulter les analyses sans compte ?',
        'Oui. Les analyses publiques sont disponibles librement et la simulation invitée utilise une bankroll fictive. Le compte permet notamment de retrouver le suivi certifié sur plusieurs appareils.'
      ],
      [
        'Pourquoi une probabilité est-elle indisponible ?',
        'Les équipes doivent avoir assez de résultats exploitables pour alimenter le modèle. Une rencontre terminée peut également précéder le registre de prévisions datées.'
      ],
      [
        'Où vérifier les résultats ?',
        'La page Performances présente les résultats sportifs et le rendement simulé avec le nombre de pronostics retenus. Le bilan interactif permet de filtrer par marché, compétition et période.'
      ]
    ]
  ]
];

export const competitions = [
  ['Ligue 1', 'ligue-1', 'fra.1', 'Le championnat de première division française.'],
  ['Ligue 2', 'ligue-2', 'fra.2', 'Le championnat de deuxième division française.'],
  ['Premier League', 'premier-league', 'eng.1', 'Le championnat de première division anglaise.'],
  ['La Liga', 'liga', 'esp.1', 'Le championnat de première division espagnole.'],
  ['Serie A', 'serie-a', 'ita.1', 'Le championnat de première division italienne.'],
  ['Bundesliga', 'bundesliga', 'ger.1', 'Le championnat de première division allemande.'],
  [
    'Ligue des champions',
    'ligue-des-champions',
    'uefa.champions',
    'La principale compétition européenne interclubs de l’UEFA.'
  ],
  [
    'Europa League',
    'ligue-europa',
    'uefa.europa',
    'La deuxième compétition européenne interclubs de l’UEFA.'
  ]
];
