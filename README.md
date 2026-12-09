# StaffSyncer

AI-personeelsplanning voor tankstations en winkels. Gebouwd met Next.js 16, Supabase en Tailwind, en gehost op Netlify.

## Wat zit erin

| Onderdeel | Pad | Wat het doet |
|---|---|---|
| Website | `/` | Landingspagina voor nieuwe klanten |
| Inloggen / account | `/inloggen` | Beheerder logt in of maakt een account (30 dagen gratis) |
| Rooster | `/rooster` | Weekrooster, open plekken vullen, **AI-planner**, publiceren, AI-chat rechtsonder |
| Medewerkers | `/medewerkers` | Ervaring, contract (vast/flex/oproep/freelancer), uren, uitnodigen voor de app |
| Diensten & bezetting | `/bezetting` | Diensten en tijden, personen per dienst per dag, regels, uitzonderingen |
| Beschikbaarheid | `/beschikbaarheid` | Vaste week en maandkalender per medewerker |
| Instellingen | `/instellingen` | Locatie, beheerder, bedrijfsgegevens, planningsregels, meldingen, proefperiode |
| Medewerker-app | `/app` | Eigen rooster (alleen bekijken), meldingen, profiel. Installeerbaar via de browser (PWA) |

**De planner** (`src/lib/planner.ts`) vult open diensten in. Hij houdt rekening met:

- beschikbaarheid
- vakantie
- contracturen
- 11 uur rust
- maximaal aantal dagen achter elkaar
- één dienst per dag
- minimaal één senior per dienst
- freelancers als laatste

Hij kost niks per keer. De **AI-chat** (`/api/ai/chat`) praat via de Claude API en kan de planner zelf aanroepen.

---

## Live zetten in 5 stappen

### 1. Supabase

1. Maak een nieuw project op [supabase.com](https://supabase.com). Kies als regio Frankfurt of Amsterdam.
2. Ga naar **SQL Editor → New query**, plak de hele inhoud van `supabase/schema.sql` en klik op **Run**.
3. Ga naar **Authentication → URL Configuration** en vul in:
   - **Site URL**: je live adres, bijvoorbeeld `https://staffsyncer.netlify.app`
   - **Redirect URLs**: `https://staffsyncer.netlify.app/**` en `http://localhost:3000/**`
4. De mailtemplates hoef je niet aan te passen: de app werkt met de standaardmails van Supabase. Wil je ze later in je eigen stijl en vanaf je eigen adres versturen? Koppel dan eigen SMTP (zie de tip hieronder).
5. Zet onder **Project Settings → API** deze drie dingen klaar: **Project URL**, **anon public key** en **service_role key**.

> Tip: de ingebouwde mail van Supabase verstuurt maar een paar mails per uur. Voor echte klanten koppel je onder **Authentication → SMTP** een eigen mailprovider, bijvoorbeeld Resend of Brevo. Gebruik daarvoor een afzender als `noreply@staffsyncer.com`.

### 2. Anthropic (AI-chat)

Maak een API-sleutel aan op [console.anthropic.com](https://console.anthropic.com) en zet er wat tegoed op. Zonder sleutel werkt alles behalve de chat. De knop "Laat AI het rooster invullen" gebruikt de eigen planner en heeft geen sleutel nodig.

### 3. Netlify

1. Ga naar **Add new site → Import from Git → GitHub** en kies `staffsyncer`.
2. De build-instellingen komen uit `netlify.toml`, daar hoef je niks te veranderen.
3. Zet onder **Site configuration → Environment variables** deze variabelen:

| Naam | Waarde |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL van Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (**geheim**) |
| `NEXT_PUBLIC_SITE_URL` | `https://jouw-site.netlify.app` (zonder `/` aan het eind) |
| `ANTHROPIC_API_KEY` | je Anthropic-sleutel |
| `ANTHROPIC_MODEL` | mag je weglaten (standaard `claude-haiku-5-5`, snel en goedkoop) |

4. Klik op **Deploy**.

### 4. Eigen domein (optioneel)

Voeg in Netlify onder **Domain management** het domein `staffsyncer.com` toe. Pas daarna in Supabase de Site URL en de Redirect URLs aan, en ook `NEXT_PUBLIC_SITE_URL` in Netlify.

### 5. Testen

1. Ga naar je site en klik op **Gratis proberen**. Maak een account aan en bevestig het via de mail.
2. Voeg medewerkers toe, met e-mail. Zij krijgen een uitnodiging, kiezen een wachtwoord en komen in de app.
3. Ga naar **Rooster → Laat AI het rooster invullen → Publiceren naar app**.

---

## Pushmeldingen

Medewerkers zetten meldingen aan in de app, onder Rooster of Profiel. Daarna krijgen ze:

- een melding als jij het rooster publiceert
- een herinnering 12 uur voor hun dienst, via de Netlify-functie `netlify/functions/shift-reminders.mts` die elk uur draait


Nodig:

1. Draai `supabase/002_pushmeldingen.sql` in Supabase. Niet nodig als je `schema.sql` na deze update hebt gedraaid.
2. Zet in Netlify `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` en `VAPID_SUBJECT`. Een nieuw sleutelpaar maak je met `npx web-push generate-vapid-keys`.

Op iPhone werkt het alleen als de app op het beginscherm staat (iOS 16.4+). Op Android werkt het in Chrome.

## Excel-koppeling (OneDrive)

StaffSyncer kan een gedeeld Excel-rooster in OneDrive of SharePoint bijwerken als je publiceert. Je beheert het onder Beheer → Excel. Zo werkt het:

1. De beheerder logt in met Microsoft.
2. Hij plakt de deellink van het bestand.
3. De AI (Claude) leest het bestand en stelt vragen over wat onduidelijk is.
4. De beheerder controleert de koppeling van de namen en codes.
5. Bij elke publicatie worden alleen de dagcellen van gekoppelde medewerkers aangepast. Opmaak en formules blijven staan.

Eenmalig instellen, een gratis Microsoft app-registratie:

1. Ga naar **portal.azure.com → Microsoft Entra ID → App registrations → New registration**.
   - Name: `StaffSyncer`
   - Supported account types: **Accounts in any organizational directory and personal Microsoft accounts**
   - Redirect URI: kies **Web** en vul `https://staffsyncer.com/api/microsoft/callback` in
2. Ga naar **Certificates & secrets → New client secret** en kopieer de **Value**.
3. Ga naar **API permissions → Add → Microsoft Graph → Delegated** en voeg `Files.ReadWrite.All`, `User.Read` en `offline_access` toe.
4. Zet in Netlify deze variabelen:
   - `MS_CLIENT_ID`: de Application (client) ID
   - `MS_CLIENT_SECRET`: de secret value
   - `TOKEN_ENCRYPTION_KEY`: een lange willekeurige tekst

Krijgt een gebruiker bij het inloggen "goedkeuring van beheerder vereist"? Dan blokkeert het bedrijf het koppelen van externe apps. De IT-afdeling moet StaffSyncer dan eerst goedkeuren.

## Database-updates

Heb je `schema.sql` al eerder gedraaid? Draai dan de updates op volgorde in de SQL Editor. Ze zijn veilig om opnieuw te draaien.

- `002_pushmeldingen.sql`
- `003_beschikbaarheid_per_dag.sql`: beschikbaarheid per dag
- `004_alleen_beheerder_beschikbaarheid.sql`: alleen de beheerder wijzigt beschikbaarheid
- `005_eigen_taken.sql`: eigen taken ("Kan werken op") per vestiging
- `006_excel_codes.sql`: Excel-code per dienst (KV, KL, N, …)
- `007_excel.sql`: koppeling met het gedeelde Excel-bestand in OneDrive

## Lokaal draaien

```bash
npm install
cp .env.example .env.local   # en vul de waarden in
npm run dev                  # http://localhost:3000
```

De planner testen:

```bash
npx tsx tests/planner.test.ts
```

## Mappen

```
supabase/schema.sql        database, beveiliging (RLS) en signup-functie
src/lib/planner.ts         het planalgoritme
src/lib/roster.ts          rooster laden uit de database + planner opslaan
src/app/(beheer)/…         beheerpagina's
src/app/app/…              medewerker-app
src/app/api/ai/chat        AI-chat (Claude)
public/manifest.webmanifest, public/sw.js   installeerbare app
```

## Nog niet ingebouwd

- Betalen met Stripe na de proefperiode
- E-mailmeldingen (pushmeldingen werken wel)
- Diensten ruilen tussen medewerkers
- Meerdere vestigingen per account: de database is er al op voorbereid
