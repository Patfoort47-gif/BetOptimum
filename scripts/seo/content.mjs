export const guides = [
  [
    'pronostics-foot',
    'Pronostics football gratuits',
    'Lire un pronostic football',
    'Comparez les chances de victoire, de nul et de défaite avant de simuler un ticket de football.',
    [
      [
        'Lire les trois issues',
        'Le 1N2 décrit un résultat à la fin du temps réglementaire. 1 signifie victoire à domicile, N match nul et 2 victoire à l’extérieur. Comparez les trois probabilités avant de retenir un événement.'
      ],
      [
        'Vérifier la base du calcul',
        'Regardez la taille de l’échantillon et la date de capture. Une équipe qui vient de changer d’entraîneur ou qui joue sur terrain neutre peut s’écarter de son historique.'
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
        'Des résultats aux buts attendus',
        'Le pipeline combine les buts marqués récemment par une équipe et les buts encaissés par son adversaire, avec un ajustement domicile et extérieur. Les échantillons proviennent de football-data.org ou d’ESPN, selon la couverture.'
      ],
      [
        'Des buts attendus aux issues',
        'Poisson attribue une probabilité à chaque nombre de buts. La grille de scores combine les deux distributions, puis additionne les cases correspondant à une victoire à domicile, un nul ou une victoire à l’extérieur. Le même principe donne les totaux de buts.'
      ],
      [
        'Limites et contrôle',
        'L’hypothèse d’indépendance simplifie les interactions entre équipes. Les petits échantillons, les changements d’effectif et les événements de match affectent la prévision. Comparez les probabilités conservées avant le coup d’envoi avec les résultats ultérieurs.'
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
