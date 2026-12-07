# Retour d'expérience — QART

## Objectif

Livrer une boutique en ligne complète et déployable : catalogue, panier, paiement Stripe, confirmation, avec des tests et une chaîne CI/CD. Le catalogue, les règles métier et la charte graphique étaient fournis ; le travail portait sur la conception technique et la qualité de l'expérience.

## Ce qui a structuré le projet

**1. Le serveur fait foi pour l'argent.** Les prix sont des entiers en millimes du stockage jusqu'au montant Stripe, et le client n'envoie jamais de prix. Ce choix rend les erreurs d'arrondi impossibles et simplifie les tests : chaque total se vérifie au millime près. Le TND étant une devise à trois décimales chez Stripe, le montant envoyé est directement en millimes (dernier chiffre à 0), avec un repli en EUR configurable.

**2. Le paiement est asynchrone.** Le navigateur ne peut pas confirmer une commande lui-même : seul le webhook signé de Stripe le fait. Trois difficultés en découlent, chacune traitée explicitement :
- *Webhooks rejoués* : Stripe peut envoyer un événement plusieurs fois. Le passage `pending → paid` est une mise à jour conditionnelle atomique ; seul le premier appel décrémente le stock.
- *Survente* : entre l'ajout au panier et le paiement, un autre client peut acheter le dernier article. La décrémentation est conditionnée au stock restant (`$elemMatch` + `$gte`) et un conflit est consigné au lieu de rendre le stock négatif. Le stock est aussi revérifié à la création du paiement (réponse 409 avec un message clair).
- *Webhook en retard ou absent* (fréquent en local) : la page de confirmation interroge l'API toutes les 2 secondes, et l'API réconcilie une commande en attente avec Stripe en réutilisant la même fonction idempotente.

**3. Un panier qui marche entre domaines.** Front sur Vercel, API sur Render : un cookie de session serait un cookie tiers, de plus en plus bloqué par les navigateurs. Un identifiant de panier aléatoire envoyé en en-tête `X-Cart-Id` évite le problème. Le panier expire au bout de 7 jours grâce à un index TTL MongoDB.

## Difficultés rencontrées

- **Combinaisons de variantes incomplètes.** Le clavier Dougga K75 a 3 options mais seulement 4 variantes sur 8 combinaisons possibles. Un sélecteur naïf mène à des combinaisons inexistantes. Le sélecteur distingue donc les valeurs disponibles, en rupture ou impossibles, et bascule vers la variante existante la plus proche ; cette logique pure est testée unitairement.
- **Tester Stripe sans réseau.** Les appels PaymentIntent sont mockés, mais les tests du webhook utilisent de **vraies signatures** générées par le SDK Stripe : la vérification de signature est donc réellement exercée.
- **Jest avec Vite.** `import.meta.env` n'existe pas sous Jest. Toute lecture de l'environnement passe par un seul module (`lib/env.ts`), remplacé par un mock dans les tests.
- **Bannières avec texte intégré.** Les visuels fournis contiennent déjà titre et bouton. Superposer du texte HTML l'aurait dupliqué : chaque diapositive est donc un lien unique dont le nom accessible reprend le titre et le sous-titre. Sur mobile, l'image est recadrée sur la zone de texte.
- **Règles React récentes.** Le linter signalait des `setState` dans des effets. Les corriger (état dérivé d'une clé plutôt que réinitialisé dans un effet) a supprimé des rendus en cascade.
- **Vérification visuelle.** Des captures d'écran automatisées (Chrome headless) ont révélé un bouton « + » qui débordait des cartes produit sur mobile, et un tiroir de panier sans nom accessible ; ce second point a été détecté par un test Testing Library.
- **Le TND refusé en production.** En ligne, Stripe a répondu « Invalid currency: tnd » : un compte ouvert hors de Tunisie n'accepte pas le dinar. Le serveur ne journalisait pas la cause, l'interface affichait seulement « service indisponible ». Après ajout d'un log de l'erreur Stripe, la cause était lisible dans les logs Render ; le repli prévu par le cahier des charges (`STRIPE_CURRENCY=eur` + `TND_TO_EUR_RATE`) a suffi, sans changer le code.
- **Un bug que seuls les vrais paiements montraient.** Le Payment Element était configuré pour ne pas demander l'e-mail (`billingDetails.email: 'never'`), mais l'e-mail n'était pas renvoyé à `confirmPayment` : Stripe.js lève alors une exception, et le bouton restait bloqué sur « Traitement en cours ». Les tests mockaient le composant entier, donc rien ne l'avait signalé. Un paiement réel en mode test, piloté dans Chrome headless, l'a révélé ; le composant a désormais ses propres tests (paramètres envoyés à Stripe, erreur de carte, exception).
- **La traduction automatique du navigateur faisait planter le paiement.** Chrome proposait de traduire le site (en français) ; une fois la page traduite, cliquer sur « Continuer vers le paiement » affichait « Failed to execute 'insertBefore' ». Google Translate remplace les nœuds texte par des balises `<font>` ; React insérait ensuite le spinner du bouton devant un nœud texte qui n'était plus dans la page. Le libellé des boutons est désormais dans son propre `<span>`, une page d'erreur en français remplace l'écran technique de React Router, et un test simule la traduction pour verrouiller le correctif.

## Ce que je referais autrement

- Partager les schémas de validation entre front et back dans un paquet commun plutôt que de les dupliquer (le doublon est actuellement couvert par les tests des deux côtés).
- Ajouter des tests de bout en bout (Playwright) sur le parcours complet avec Stripe en mode test.
- Envoyer un e-mail de confirmation (service transactionnel) déclenché par le webhook.
- Prévoir dès le départ des données de démonstration : sans clés Stripe, aucune commande ne pouvait exister, et l'espace client comme le back-office restaient vides. Un seed de commandes réalistes (articles et prix réels du catalogue) a corrigé ce point.

## Bilan

L'essentiel de la valeur est dans les cas limites : stock, idempotence, devise à trois décimales, accès aux commandes d'invités. Les isoler dans des services testables (79 tests backend, 55 tests frontend) a permis de faire évoluer l'interface avec confiance.
