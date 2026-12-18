// Conținutul cu care pornește baza de date prima dată (dacă nu există date vechi de importat).
// După pornire, totul se schimbă din /echipa și /boss, nu de aici.

const defaults = {
  "media": {
    "hero": {
      "video": "/videos/intro.mp4",
      "poster": "/posters/intro.jpg"
    },
    "showreel": {
      "video": "/videos/showreel.mp4",
      "poster": "/posters/showreel.jpg"
    }
  },
  "members": [
    {
      "slug": "raul",
      "name": "Raul",
      "role": "dj",
      "visible": true,
      "tagline": "Începe calm. Până la final nu mai stă nimeni pe scaun.",
      "bio": "Raul cântă la baluri, petreceri private și în club. Alege piesele după ce vede pe ring, fără listă scrisă dinainte.",
      "genres": [],
      "events": [
        "Baluri",
        "Petreceri private",
        "Club"
      ],
      "photo": "",
      "video": "",
      "poster": "",
      "links": {
        "instagram": "",
        "tiktok": "",
        "soundcloud": "",
        "youtube": ""
      },
      "calendarUrl": ""
    },
    {
      "slug": "sandru",
      "name": "Șandru",
      "role": "dj",
      "visible": true,
      "tagline": "Știe în trei piese ce vrea sala.",
      "bio": "Șandru pune piesa potrivită la fiecare moment al serii, de la intrarea invitaților până la ultimul dans.",
      "genres": [],
      "events": [
        "Baluri",
        "Nunți",
        "Corporate"
      ],
      "photo": "",
      "video": "",
      "poster": "",
      "links": {
        "instagram": "",
        "tiktok": "",
        "soundcloud": "",
        "youtube": ""
      },
      "calendarUrl": ""
    },
    {
      "slug": "misu",
      "name": "Misu",
      "role": "dj",
      "visible": true,
      "tagline": "Energie de club, în orice sală.",
      "bio": "Misu amestecă hituri cunoscute cu piese noi. Nu face pauze, deci ringul nu se golește.",
      "genres": [],
      "events": [
        "Club",
        "Petreceri private",
        "Baluri"
      ],
      "photo": "",
      "video": "",
      "poster": "",
      "links": {
        "instagram": "",
        "tiktok": "",
        "soundcloud": "",
        "youtube": ""
      },
      "calendarUrl": ""
    },
    {
      "slug": "predoi",
      "name": "Predoi",
      "role": "dj",
      "visible": true,
      "tagline": "Muzica și imaginea merg împreună pe scenă.",
      "bio": "Predoi mixează și se ocupă de imagine: LED wall, proiecții și tot ce se vede în spatele DJ-ului.",
      "genres": [],
      "events": [
        "Concerte",
        "Lansări",
        "Corporate"
      ],
      "photo": "",
      "video": "",
      "poster": "",
      "links": {
        "instagram": "",
        "tiktok": "",
        "soundcloud": "",
        "youtube": ""
      },
      "calendarUrl": ""
    },
    {
      "slug": "razvan",
      "name": "Răzvan",
      "role": "lights",
      "visible": true,
      "tagline": "Face luminile.",
      "bio": "Răzvan programează luminile pe muzica DJ-ului: moving heads, laser și fum, pe momentele serii.",
      "genres": [],
      "events": [
        "Lumini de scenă",
        "Laser",
        "Efecte"
      ],
      "photo": "",
      "video": "",
      "poster": "",
      "links": {
        "instagram": "",
        "tiktok": "",
        "soundcloud": "",
        "youtube": ""
      },
      "calendarUrl": ""
    }
  ]
};

export default defaults;
