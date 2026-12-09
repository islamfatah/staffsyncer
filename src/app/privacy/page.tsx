import { LegalPage } from "@/components/LegalPage";
import { COMPANY } from "@/lib/company";

export const metadata = { title: "Privacyverklaring" };

export default function Privacy() {
  return (
    <LegalPage title="Privacyverklaring" updated="9 december 2026">
      <p>
        StaffSyncer is software voor personeelsplanning. In deze verklaring lees je welke persoonsgegevens we verwerken, waarom, hoe lang we ze
        bewaren en welke rechten je hebt. We houden ons aan de Algemene Verordening Gegevensbescherming (AVG).
      </p>

      <h2>1. Wie zijn wij</h2>
      <p>
        StaffSyncer wordt aangeboden door {COMPANY.name}, {COMPANY.address}, ingeschreven bij de KvK onder nummer {COMPANY.kvk}. Vragen over privacy
        stuur je naar <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.
      </p>

      <h2>2. Twee rollen: verantwoordelijke en verwerker</h2>
      <p>
        <strong>Wij zijn verwerkingsverantwoordelijke</strong> voor de gegevens van onze klanten (de bedrijven en beheerders die een account
        aanmaken) en van bezoekers van onze website.
      </p>
      <p>
        <strong>Wij zijn verwerker</strong> voor de gegevens van medewerkers die een klant in StaffSyncer zet, zoals naam, rooster en
        beschikbaarheid. De werkgever (onze klant) is daarvoor verantwoordelijk en bepaalt welke gegevens erin komen. Wij verwerken die gegevens
        alleen in opdracht van de klant en volgens de verwerkersafspraken in onze <a href="/voorwaarden">voorwaarden</a>. Ben je medewerker en wil
        je je rechten uitoefenen? Neem dan eerst contact op met je werkgever. Wij helpen je werkgever daarbij.
      </p>

      <h2>3. Welke gegevens we verwerken</h2>
      <table>
        <thead>
          <tr><th>Van wie</th><th>Welke gegevens</th><th>Waarvoor</th></tr>
        </thead>
        <tbody>
          <tr><td>Beheerders (klanten)</td><td>Naam, e-mailadres, telefoonnummer, wachtwoord (versleuteld), bedrijfsnaam, adres vestiging, KvK- en btw-nummer</td><td>Account aanmaken en beveiligen, de dienst leveren, contact, facturatie</td></tr>
          <tr><td>Medewerkers</td><td>Naam, e-mailadres, ervaringsniveau, contractsoort, contracturen, uurtarief (freelancers), vaardigheden, beschikbaarheid, vakantie- en vrije dagen, ingeplande diensten</td><td>Het rooster maken en tonen, de medewerker-app laten werken</td></tr>
          <tr><td>Alle gebruikers</td><td>Inloggegevens, apparaat- en browsergegevens voor pushmeldingen, technische logbestanden (zoals IP-adres en tijdstip)</td><td>Inloggen, meldingen sturen, beveiliging en storingen oplossen</td></tr>
          <tr><td>Websitebezoekers</td><td>Technische gegevens van je bezoek</td><td>De website laten werken</td></tr>
        </tbody>
      </table>
      <p>
        StaffSyncer is niet bedoeld voor bijzondere persoonsgegevens, zoals gezondheidsgegevens of de reden van ziekte. Zet die er niet in. Vul
        bij afwezigheid alleen in dát iemand niet beschikbaar is.
      </p>

      <h2>4. Grondslagen</h2>
      <ul>
        <li><strong>Uitvoering van de overeenkomst</strong>: om het account en de dienst te leveren.</li>
        <li><strong>Wettelijke verplichting</strong>: bijvoorbeeld het bewaren van facturen voor de Belastingdienst.</li>
        <li><strong>Gerechtvaardigd belang</strong>: beveiliging, misbruik voorkomen en de dienst verbeteren.</li>
        <li><strong>Toestemming</strong>: voor pushmeldingen. Die zet je zelf aan en kun je altijd weer uitzetten.</li>
      </ul>

      <h2>5. De AI-planner en de AI-chat</h2>
      <p>
        De knop &quot;Laat AI het rooster invullen&quot; gebruikt ons eigen planalgoritme. Dat draait op onze eigen servers en stuurt niets naar
        derden.
      </p>
      <p>
        De AI-chat gebruikt de Claude API van Anthropic. Als een beheerder de chat gebruikt, sturen we de vraag mee met de gegevens die nodig zijn
        om te antwoorden: de diensten, de bezetting, de voornamen, het ervaringsniveau en de contracturen van het team, en wie wanneer is ingepland
        of afwezig is. Anthropic gebruikt gegevens die via de API binnenkomen standaard niet om zijn modellen te trainen. De AI doet alleen
        voorstellen. De beheerder beslist en publiceert het rooster zelf. Er vindt geen geautomatiseerde besluitvorming plaats met rechtsgevolgen
        voor medewerkers.
      </p>

      <h2>6. Met wie we gegevens delen</h2>
      <p>We verkopen nooit gegevens. We werken alleen met deze dienstverleners (subverwerkers):</p>
      <table>
        <thead>
          <tr><th>Partij</th><th>Waarvoor</th><th>Waar</th></tr>
        </thead>
        <tbody>
          <tr><td>Supabase</td><td>Database, inloggen en e-mail voor accounts</td><td>EU (Stockholm, Zweden)</td></tr>
          <tr><td>Netlify</td><td>Hosting van de website en de app</td><td>VS en wereldwijd netwerk</td></tr>
          <tr><td>Anthropic</td><td>AI-chat (alleen als die gebruikt wordt)</td><td>VS</td></tr>
          <tr><td>Google, Apple, Mozilla</td><td>Pushmeldingen afleveren op je telefoon of browser</td><td>Wereldwijd</td></tr>
        </tbody>
      </table>
      <p>
        Gaan gegevens naar een land buiten de Europese Economische Ruimte? Dan gebeurt dat alleen met passende waarborgen, zoals het EU-VS Data
        Privacy Framework of de standaardcontractbepalingen van de Europese Commissie.
      </p>

      <h2>7. Hoe lang we gegevens bewaren</h2>
      <ul>
        <li>Account- en roostergegevens: zolang het account actief is.</li>
        <li>Na opzeggen of verwijderen van het account: binnen 30 dagen verwijderd, behalve wat we wettelijk moeten bewaren.</li>
        <li>Facturen en betaalgegevens: 7 jaar (fiscale bewaarplicht).</li>
        <li>Een medewerker die de beheerder verwijdert, verdwijnt direct uit het rooster en de app.</li>
        <li>Technische logbestanden: maximaal 90 dagen.</li>
      </ul>

      <h2>8. Beveiliging</h2>
      <p>
        Alle verbindingen zijn versleuteld (https). Wachtwoorden slaan we versleuteld op. Elk bedrijf kan alleen zijn eigen gegevens zien, wat in de
        database zelf wordt afgedwongen. Medewerkers zien alleen hun eigen gegevens en het gepubliceerde rooster van hun vestiging.
      </p>

      <h2>9. Cookies</h2>
      <p>
        We gebruiken alleen functionele cookies die nodig zijn om ingelogd te blijven. We gebruiken geen tracking- of advertentiecookies. Daarom
        vragen we geen toestemming voor cookies.
      </p>

      <h2>10. Jouw rechten</h2>
      <p>
        Je hebt recht op inzage, correctie, verwijdering, beperking van de verwerking, overdraagbaarheid van je gegevens en bezwaar. Een verzoek
        doe je via <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>. We reageren binnen een maand. Ben je medewerker van een klant? Dan
        sturen we je verzoek door naar je werkgever en helpen we hem om het af te handelen.
      </p>
      <p>
        Ben je het niet eens met hoe we met je gegevens omgaan? Dan kun je een klacht indienen bij de{" "}
        <a href="https://autoriteitpersoonsgegevens.nl" target="_blank" rel="noreferrer">Autoriteit Persoonsgegevens</a>.
      </p>

      <h2>11. Wijzigingen</h2>
      <p>
        We kunnen deze verklaring aanpassen, bijvoorbeeld als we nieuwe functies toevoegen. Bij belangrijke wijzigingen laten we het klanten vooraf
        weten. De datum bovenaan laat zien wanneer de verklaring voor het laatst is bijgewerkt.
      </p>
    </LegalPage>
  );
}
