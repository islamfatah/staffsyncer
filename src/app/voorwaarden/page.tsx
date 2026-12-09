import { LegalPage } from "@/components/LegalPage";
import { COMPANY } from "@/lib/company";

export const metadata = { title: "Algemene voorwaarden" };

export default function Voorwaarden() {
  return (
    <LegalPage title="Algemene voorwaarden" updated="9 december 2026">
      <p>
        Deze voorwaarden gelden voor het gebruik van StaffSyncer: de website, de beheeromgeving en de medewerker-app. Door een account aan te maken
        ga je akkoord met deze voorwaarden en met onze <a href="/privacy">privacyverklaring</a>.
      </p>

      <h2>1. Definities</h2>
      <ul>
        <li><strong>StaffSyncer, wij</strong>: {COMPANY.name}, {COMPANY.address}, KvK {COMPANY.kvk}.</li>
        <li><strong>Klant, jij</strong>: het bedrijf of de persoon die een account aanmaakt om personeel in te plannen.</li>
        <li><strong>Beheerder</strong>: een gebruiker die namens de klant het rooster beheert.</li>
        <li><strong>Medewerker</strong>: iemand die de klant toevoegt en die via de app zijn rooster bekijkt.</li>
        <li><strong>Dienst</strong>: de software StaffSyncer, inclusief updates.</li>
      </ul>

      <h2>2. Account</h2>
      <ul>
        <li>Je moet minimaal 18 jaar zijn en handelen voor een bedrijf of organisatie om een klantaccount aan te maken.</li>
        <li>Je zorgt dat de gegevens bij je account kloppen en houdt je wachtwoord geheim.</li>
        <li>Je bent verantwoordelijk voor alles wat er via jouw account en de accounts van je beheerders gebeurt.</li>
        <li>Je mag alleen mensen toevoegen met wie je een werk- of opdrachtrelatie hebt.</li>
      </ul>

      <h2>3. Proefperiode en prijzen</h2>
      <ul>
        <li>De eerste 30 dagen zijn gratis. Er wordt niets automatisch afgeschreven en je hebt geen creditcard nodig.</li>
        <li>Na de proefperiode kies je een betaald pakket of stop je. Kies je niets, dan kunnen we de toegang beperken.</li>
        <li>De prijzen staan op de website. Alle bedragen zijn exclusief btw, tenzij anders vermeld.</li>
        <li>Een abonnement loopt per maand en verlengt automatisch, tenzij je het opzegt.</li>
        <li>We mogen de prijzen aanpassen. Dat laten we minimaal 30 dagen van tevoren weten. Ben je het er niet mee eens, dan kun je opzeggen voordat de nieuwe prijs ingaat.</li>
      </ul>

      <h2>4. Gebruik van de dienst</h2>
      <p>Je gebruikt StaffSyncer alleen waarvoor het bedoeld is. Het is niet toegestaan om:</p>
      <ul>
        <li>de dienst te gebruiken in strijd met de wet, waaronder de privacywet;</li>
        <li>bijzondere persoonsgegevens in te voeren, zoals gezondheidsgegevens of de reden van ziekte;</li>
        <li>de beveiliging te omzeilen, de dienst te overbelasten of te proberen bij gegevens van andere klanten te komen;</li>
        <li>de software te kopiëren, door te verkopen of na te bouwen.</li>
      </ul>
      <p>Bij misbruik mogen we je account tijdelijk of definitief blokkeren.</p>

      <h2>5. De AI-planner en jouw verantwoordelijkheid</h2>
      <p>
        StaffSyncer doet voorstellen voor het rooster: met ons eigen planalgoritme of met de AI-chat. Die voorstellen houden rekening met de regels
        die jij instelt, zoals rusttijden, contracturen en beschikbaarheid. Ze zijn wel afhankelijk van de gegevens die jij invoert, en ze kunnen
        fouten bevatten.
      </p>
      <p>
        <strong>Jij controleert het rooster voordat je het publiceert.</strong> Je blijft als werkgever zelf verantwoordelijk voor het naleven van
        de Arbeidstijdenwet, cao-afspraken, arbeidscontracten en andere regels. StaffSyncer is geen juridisch of HR-advies.
      </p>

      <h2>6. Beschikbaarheid en onderhoud</h2>
      <ul>
        <li>We doen ons best om StaffSyncer altijd bereikbaar te houden, maar kunnen geen ononderbroken werking garanderen.</li>
        <li>Gepland onderhoud doen we zoveel mogelijk buiten drukke uren. Bij groot onderhoud laten we het vooraf weten.</li>
        <li>Pushmeldingen lopen via diensten van derden (Google, Apple, Mozilla). We kunnen niet garanderen dat elke melding op tijd aankomt. Controleer je rooster daarom altijd in de app.</li>
        <li>We mogen de dienst verbeteren en functies aanpassen. Belangrijke functies halen we niet zonder aankondiging weg.</li>
      </ul>

      <h2>7. Gegevens en verwerkersafspraken</h2>
      <p>
        De gegevens die jij invoert blijven van jou. Voor de gegevens van je medewerkers ben jij verwerkingsverantwoordelijke en zijn wij verwerker.
        Daarvoor gelden deze afspraken:
      </p>
      <ul>
        <li>We verwerken de gegevens alleen om de dienst te leveren en volgens jouw instructies.</li>
        <li>Iedereen bij ons die toegang heeft tot de gegevens, heeft een geheimhoudingsplicht.</li>
        <li>We nemen passende technische en organisatorische beveiligingsmaatregelen, zoals beschreven in de privacyverklaring.</li>
        <li>We schakelen alleen de subverwerkers in die in de privacyverklaring staan. Nieuwe subverwerkers laten we vooraf weten, zodat je bezwaar kunt maken.</li>
        <li>We helpen je bij verzoeken van medewerkers, zoals inzage of verwijdering.</li>
        <li>Bij een datalek dat jouw gegevens raakt, laten we het je zonder onnodige vertraging weten, en binnen 48 uur nadat we het ontdekt hebben.</li>
        <li>Na het einde van de overeenkomst verwijderen we de gegevens binnen 30 dagen. Daarvoor kun je ze laten exporteren.</li>
      </ul>
      <p>Heb je een aparte, ondertekende verwerkersovereenkomst nodig? Mail ons, dan sturen we die op.</p>

      <h2>8. Aansprakelijkheid</h2>
      <ul>
        <li>Onze aansprakelijkheid is beperkt tot directe schade en tot maximaal het bedrag dat je in de 12 maanden voor de schade aan ons hebt betaald.</li>
        <li>Tijdens de gratis proefperiode zijn we niet aansprakelijk, behalve bij opzet of grove nalatigheid.</li>
        <li>We zijn niet aansprakelijk voor indirecte schade, zoals gemiste omzet, boetes of een onderbezette dienst door een fout in het rooster.</li>
        <li>Deze beperkingen gelden niet bij opzet of bewuste roekeloosheid van ons.</li>
      </ul>

      <h2>9. Opzeggen en beëindigen</h2>
      <ul>
        <li>Je kunt je abonnement altijd per het einde van de lopende maand opzeggen, via de instellingen of per mail.</li>
        <li>Wij kunnen de overeenkomst opzeggen met 30 dagen opzegtermijn, of direct bij ernstig misbruik of niet betalen.</li>
        <li>Na het einde van de overeenkomst verwijderen we je gegevens zoals beschreven in artikel 7.</li>
      </ul>

      <h2>10. Wijzigingen van deze voorwaarden</h2>
      <p>
        We kunnen deze voorwaarden aanpassen. Belangrijke wijzigingen laten we minimaal 30 dagen van tevoren weten. Blijf je StaffSyncer daarna
        gebruiken, dan ga je akkoord met de nieuwe voorwaarden.
      </p>

      <h2>11. Toepasselijk recht</h2>
      <p>
        Op deze voorwaarden is Nederlands recht van toepassing. Geschillen leggen we voor aan de bevoegde rechter in het arrondissement waar{" "}
        {COMPANY.name} is gevestigd, tenzij de wet iets anders voorschrijft. We proberen een probleem natuurlijk eerst samen op te lossen.
      </p>

      <h2>12. Contact</h2>
      <p>
        Vragen over deze voorwaarden? Mail naar <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.
      </p>
    </LegalPage>
  );
}
