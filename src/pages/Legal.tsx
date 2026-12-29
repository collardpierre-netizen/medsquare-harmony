import { ReactNode, useEffect } from "react";
import { Link } from "react-router-dom";
import BetaLayout from "@/components/beta/BetaLayout";
import { openCookieSettings } from "@/lib/consent";

// Mentions légales, politique de confidentialité et politique cookies de MedSquare SRL.

const UPDATED = "29 décembre 2026";

const COMPANY = {
  name: "MedSquare SRL",
  address: "Rue de la Procession 25, 7822 Ath (Meslin-l’Évêque), Belgique",
  bce: "1023.173.618",
  email: "medsquare7822@gmail.com",
  phone: "+32 498 64 41 30",
};

const LegalShell = ({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) => {
  useEffect(() => {
    document.title = `${title} — MedSquare`;
    window.scrollTo(0, 0);
  }, [title]);
  return (
    <BetaLayout dark={false} banner={false}>
      <article className="mx-auto max-w-[820px] px-5 md:px-8 py-14 md:py-20">
        <p className="text-sm text-[#3F5148]">Dernière mise à jour : {UPDATED}</p>
        <h1 className="font-display text-4xl md:text-6xl font-semibold tracking-[-0.04em] text-[#084734] mt-2">{title}</h1>
        {intro && <p className="text-[17px] text-[#3F5148] leading-relaxed mt-5">{intro}</p>}
        <nav aria-label="Documents juridiques" className="flex flex-wrap gap-2 mt-8">
          {[
            ["/mentions-legales", "Mentions légales"],
            ["/confidentialite", "Confidentialité"],
            ["/cookies", "Cookies"],
          ].map(([to, label]) => (
            <Link key={to} to={to} className="rounded-full border border-[#C9D3CC] bg-white px-4 py-2 text-sm hover:border-[#084734]">
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-10 flex flex-col gap-9 text-[15.5px] leading-relaxed text-[#1F3329] [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-[#084734] [&_h2]:mb-3 [&_p+p]:mt-3 [&_ul+p]:mt-3 [&_p+ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mt-2 [&_li]:mt-1.5 [&_a]:text-[#084734] [&_a]:underline [&_a]:underline-offset-2">
          {children}
        </div>
      </article>
    </BetaLayout>
  );
};

const Identity = () => (
  <ul>
    <li>Dénomination : {COMPANY.name} (société à responsabilité limitée)</li>
    <li>Siège : {COMPANY.address}</li>
    <li>Numéro d’entreprise (BCE) : {COMPANY.bce}</li>
    <li>MedSquare SRL n’est pas assujettie à la TVA : les prix affichés sont des prix finaux, toutes taxes comprises.</li>
    <li>
      E-mail : <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
    </li>
    <li>
      Téléphone : <a href="tel:+32498644130">{COMPANY.phone}</a>
    </li>
  </ul>
);

export const MentionsLegales = () => (
  <LegalShell title="Mentions légales" intro="Les informations légales sur l’éditeur du site medsquare.be et les conditions d’utilisation du site.">
    <section>
      <h2>Éditeur du site</h2>
      <p>Le site medsquare.be est édité par :</p>
      <Identity />
      <p>Responsable de la publication : Pierre Collard.</p>
    </section>

    <section>
      <h2>Hébergement</h2>
      <p>
        Le site est hébergé et déployé via la plateforme Lovable (lovable.dev). Les données (comptes, réservations, inscriptions) sont stockées par Supabase
        (supabase.com), qui fournit la base de données et l’authentification. Les e-mails automatiques sont envoyés par Resend (resend.com).
      </p>
    </section>

    <section>
      <h2>Ce que fait MedSquare</h2>
      <p>
        MedSquare est un centre qui met des cabinets et une salle polyvalente à disposition de praticiens et d’enseignants indépendants. MedSquare ne dispense
        pas de soins et n’est pas un établissement de soins.
      </p>
      <p>
        Chaque praticien exerce sous sa propre responsabilité, dans le respect des règles de sa profession. Les informations publiées sur sa fiche (discipline,
        parcours, tarifs, photos) sont fournies par lui et relèvent de sa responsabilité. Les rendez-vous, les soins et leur facturation se règlent directement
        entre vous et le praticien.
      </p>
    </section>

    <section>
      <h2>Utilisation du site</h2>
      <p>
        Le site présente le centre, ses praticiens, ses cours et ses espaces à louer. Il permet aussi de contacter un praticien, de s’inscrire à un cours et,
        pour les locataires, de gérer leurs réservations dans un espace connecté.
      </p>
      <p>
        Les informations du site sont données à titre indicatif. Nous faisons notre possible pour qu’elles soient exactes et à jour (horaires, disponibilités,
        tarifs), mais nous ne pouvons pas garantir l’absence d’erreur. Les disponibilités affichées ne valent pas réservation : seule une réservation confirmée
        engage MedSquare. La location d’un espace est régie par la convention signée avec le locataire.
      </p>
      <p>
        Le site ne remplace pas un avis médical. En cas d’urgence, appelez le 112.
      </p>
    </section>

    <section>
      <h2>Comptes et espace locataire</h2>
      <p>
        Vous êtes responsable de la confidentialité de vos identifiants et des actions faites depuis votre compte. Prévenez-nous sans attendre si vous pensez
        que votre compte est utilisé par quelqu’un d’autre. Nous pouvons suspendre un compte utilisé de façon abusive ou contraire à ces conditions.
      </p>
    </section>

    <section>
      <h2>Propriété intellectuelle</h2>
      <p>
        Les textes, la charte graphique, le logo MedSquare, les photos et les illustrations du site sont protégés. Vous ne pouvez pas les reproduire sans
        accord écrit préalable, sauf pour un usage strictement privé. Les photos et textes des fiches praticiens appartiennent à leurs auteurs.
      </p>
    </section>

    <section>
      <h2>Liens vers d’autres sites</h2>
      <p>Le site renvoie vers des sites extérieurs (sites de praticiens, Google Maps, réseaux sociaux). Nous ne sommes pas responsables de leur contenu.</p>
    </section>

    <section>
      <h2>Vos données</h2>
      <p>
        Le traitement de vos données personnelles est décrit dans la <Link to="/confidentialite">politique de confidentialité</Link>, et l’usage des cookies dans
        la <Link to="/cookies">politique cookies</Link>.
      </p>
    </section>

    <section>
      <h2>Droit applicable</h2>
      <p>
        Ces conditions sont soumises au droit belge. En cas de litige, et à défaut d’accord amiable, les tribunaux compétents sont ceux de l’arrondissement
        judiciaire du Hainaut, sans préjudice des règles protectrices dont bénéficient les consommateurs.
      </p>
    </section>
  </LegalShell>
);

export const Confidentialite = () => (
  <LegalShell
    title="Politique de confidentialité"
    intro="Quelles données nous collectons sur le site, pourquoi, combien de temps nous les gardons, et comment exercer vos droits. Cette politique suit le règlement général sur la protection des données (RGPD)."
  >
    <section>
      <h2>Qui est responsable de vos données</h2>
      <p>Le responsable du traitement est :</p>
      <Identity />
      <p>
        Pour toute question ou demande sur vos données, écrivez-nous à <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.
      </p>
    </section>

    <section>
      <h2>Les données que nous traitons, et pourquoi</h2>
      <ul>
        <li>
          <b>Contacter un praticien</b> via sa fiche : nom, e-mail, téléphone si vous le donnez, et votre message. Nous les transmettons au praticien concerné
          pour qu’il vous réponde, et nous les gardons dans son espace « Mes demandes ». Base : votre demande (mesures précontractuelles).
        </li>
        <li>
          <b>S’inscrire à un cours ou un atelier</b> : nom, e-mail et, selon le formulaire, téléphone. Ils servent à gérer l’inscription, à vous envoyer les
          confirmations et rappels, et sont communiqués à l’enseignant qui organise le cours. Base : l’exécution de votre inscription.
        </li>
        <li>
          <b>Louer un espace, demander une visite ou un devis</b> : nom, organisation, e-mail, téléphone, détails du projet (dates, participants, horaires).
          Ils servent à vous répondre et, si vous louez, à établir la convention et la facturation. Base : mesures précontractuelles puis contrat.
        </li>
        <li>
          <b>Compte locataire ou utilisateur</b> : nom, prénom, e-mail, mot de passe (chiffré, nous ne le voyons pas) et, pour les praticiens, les
          informations de leur fiche publique. Ils servent à faire fonctionner l’espace connecté, les réservations et la vitrine du praticien. Base : contrat.
        </li>
        <li>
          <b>Réservations et facturation</b> : salles, créneaux, montants, documents acceptés. Base : contrat et obligations comptables et fiscales.
        </li>
        <li>
          <b>Formulaire de contact</b> : nom, e-mail, téléphone, message. Base : votre demande.
        </li>
      </ul>
      <p>
        Nous n’utilisons pas d’outil de mesure d’audience ni de publicité, nous ne vendons pas vos données et nous ne prenons aucune décision automatisée à
        votre sujet.
      </p>
    </section>

    <section>
      <h2>Données de santé</h2>
      <p>
        Le site n’est pas un dossier médical. Quand vous écrivez à un praticien, limitez votre message à ce qui est utile pour prendre contact : vous
        pourrez expliquer votre situation en détail directement avec lui. Si vous choisissez de mentionner des informations de santé, elles ne servent qu’à
        transmettre votre demande au praticien. Une fois votre message reçu, c’est le praticien qui est responsable de la suite qu’il lui donne, dans le
        respect de son secret professionnel.
      </p>
    </section>

    <section>
      <h2>Qui y a accès</h2>
      <ul>
        <li>L’équipe de MedSquare, pour gérer le centre, les réservations et les demandes.</li>
        <li>Le praticien ou l’enseignant concerné par votre demande ou votre inscription.</li>
        <li>
          Nos prestataires techniques, qui agissent pour notre compte : Lovable (hébergement du site), Supabase (base de données et authentification),
          Resend (envoi des e-mails). Si vous acceptez les contenus externes, Google reçoit aussi les données techniques liées à l’affichage des cartes.
        </li>
      </ul>
      <p>
        Certains de ces prestataires sont établis hors de l’Union européenne, notamment aux États-Unis. Dans ce cas, le transfert repose sur les garanties
        prévues par le RGPD : décision d’adéquation de la Commission européenne (cadre de protection des données UE–États-Unis) ou clauses contractuelles
        types.
      </p>
    </section>

    <section>
      <h2>Combien de temps nous les gardons</h2>
      <ul>
        <li>Messages aux praticiens et demandes de contact ou de location sans suite : 2 ans après le dernier échange.</li>
        <li>Inscriptions aux cours : 2 ans après la séance.</li>
        <li>Comptes : tant que le compte est actif, puis supprimés dans un délai raisonnable après sa clôture.</li>
        <li>Réservations, conventions et factures : pendant la durée imposée par la législation comptable et fiscale belge.</li>
      </ul>
    </section>

    <section>
      <h2>Vos droits</h2>
      <p>
        Vous pouvez demander à accéder à vos données, à les faire corriger ou supprimer, à en limiter l’usage, à vous opposer à un traitement ou à
        recevoir vos données dans un format réutilisable. Écrivez-nous à <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> : nous répondons dans le
        mois. Nous pouvons vous demander de confirmer votre identité.
      </p>
      <p>
        Si vous estimez que vos droits ne sont pas respectés, vous pouvez introduire une plainte auprès de l’Autorité de protection des données, rue de la
        Presse 35, 1000 Bruxelles (
        <a href="https://www.autoriteprotectiondonnees.be" target="_blank" rel="noreferrer">
          www.autoriteprotectiondonnees.be
        </a>
        ).
      </p>
    </section>

    <section>
      <h2>Sécurité</h2>
      <p>
        Les échanges avec le site sont chiffrés (HTTPS), les mots de passe sont stockés sous forme chiffrée et l’accès aux données est limité selon le rôle
        de chacun (administrateur, locataire, visiteur).
      </p>
    </section>

    <section>
      <h2>Modifications</h2>
      <p>Nous pouvons mettre à jour cette politique. La date de la dernière version figure en haut de la page.</p>
    </section>
  </LegalShell>
);

export const Cookies = () => (
  <LegalShell
    title="Politique cookies"
    intro="Le site garde le strict nécessaire pour fonctionner. Rien ne sert à mesurer votre visite ni à vous montrer de la publicité."
  >
    <section>
      <h2>Ce qui est toujours actif</h2>
      <p>Ces éléments sont nécessaires au fonctionnement du site. Ils sont stockés dans votre navigateur et ne demandent pas d’accord :</p>
      <ul>
        <li>
          <b>Session de connexion</b> (stockage local du navigateur) : vous garde connecté à votre espace locataire. Supprimée quand vous vous déconnectez.
        </li>
        <li>
          <b>Votre choix sur les cookies</b> (ms_consent_v1) : retient votre réponse au bandeau pour ne pas vous la redemander à chaque visite.
        </li>
        <li>
          <b>Préférences d’affichage de l’espace locataire</b> (stockage local) : par exemple un message d’information déjà fermé.
        </li>
      </ul>
    </section>

    <section>
      <h2>Ce qui demande votre accord</h2>
      <p>
        <b>Contenus externes</b> : les cartes Google Maps et les vidéos intégrées sont chargées depuis les serveurs de leurs fournisseurs, qui peuvent déposer
        leurs propres cookies et recevoir votre adresse IP. Tant que vous n’avez pas accepté, elles sont remplacées par un encart et un lien vers
        l’itinéraire.
      </p>
      <p>Les polices de caractères et les images du site sont hébergées chez nous : elles n’entraînent aucun appel à un service tiers.</p>
    </section>

    <section>
      <h2>Changer d’avis</h2>
      <p>Vous pouvez modifier votre choix à tout moment.</p>
      <p>
        <button
          type="button"
          onClick={openCookieSettings}
          className="rounded-full bg-[#084734] text-white px-5 py-3 text-sm font-semibold no-underline"
        >
          Gérer les cookies
        </button>
      </p>
      <p>Vous pouvez aussi effacer les données du site depuis les réglages de votre navigateur.</p>
    </section>

    <section>
      <h2>Contact</h2>
      <p>
        Une question ? Écrivez-nous à <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>. Pour le reste, voir la{" "}
        <Link to="/confidentialite">politique de confidentialité</Link>.
      </p>
    </section>
  </LegalShell>
);
