require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const rateLimit = require('express-rate-limit');

const { connectDB } = require('./config/db');
const Content = require('./models/Content');
const errorHandler = require('./middleware/errorHandler');
const { seedSampleVideos } = require('./services/videoSeeder');

const app = express();
const PORT = process.env.PORT || 5000;

// Security & Logger Middlewares
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP constraints to allow loading CDN assets like hls.js and picsum photos
  crossOriginEmbedderPolicy: false
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiter for Authentication endpoints: 100 requests per 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' }
});
app.use('/api/auth', authLimiter);

// Mount Api Routers
app.use('/api/auth', require('./routes/auth'));
app.use('/api/content', require('./routes/content'));
app.use('/api/stream', require('./routes/stream'));
app.use('/api/upload', require('./routes/upload'));
app.use('/api/list', require('./routes/list'));

// Serve Frontend static files for SPA routing
app.use(express.static(path.join(__dirname, '../frontend')));

// Fallback for non-API page requests to return frontend index.html
app.get(/^(?!\/api).*$/, (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Global Error Handler Middleware
app.use(errorHandler);

// Seed Database helper function
async function seedDatabase() {
  try {
    const count = await Content.countDocuments();
    if (count > 0) {
      console.log('Database already has catalog data. Skipping seed.');
      return;
    }

    console.log('Content collection empty. Seeding 30 mock records...');
    
    const SEED_CONTENT = [
      {
        title: "Stranger Things",
        year: 2024,
        type: "series",
        duration: "4 Seasons",
        genres: ["Sci-Fi", "Horror", "Drama"],
        categories: ["Trending Now", "Top 10 in India", "Award-Winning TV"],
        isTrending: true,
        isTopTen: true,
        isNew: false,
        featured: true,
        matchScore: 98,
        rating: "U/A 16+",
        cast: ["Winona Ryder", "David Harbour", "Millie Bobby Brown"],
        director: "Duffer Brothers",
        description: "When a young boy vanishes, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces and one strange little girl."
      },
      {
        title: "Squid Game",
        year: 2023,
        type: "series",
        duration: "1 Season",
        genres: ["Thriller", "Drama", "Action"],
        categories: ["Trending Now", "Top 10 in India", "Action & Adventure"],
        isTrending: true,
        isTopTen: true,
        isNew: false,
        matchScore: 96,
        rating: "A",
        cast: ["Lee Jung-jae", "Park Hae-soo", "Wi Ha-jun"],
        director: "Hwang Dong-hyuk",
        description: "Hundreds of cash-strapped players accept a strange invitation to compete in children's games. Inside, a tempting prize awaits with deadly high stakes."
      },
      {
        title: "Wednesday",
        year: 2023,
        type: "series",
        duration: "1 Season",
        genres: ["Mystery", "Fantasy", "Comedy"],
        categories: ["Trending Now", "Top 10 in India", "New Releases"],
        isTrending: true,
        isTopTen: true,
        isNew: true,
        matchScore: 95,
        rating: "U/A 13+",
        cast: ["Jenna Ortega", "Gwendoline Christie", "Riki Lindhome"],
        director: "Tim Burton",
        description: "Smart, sarcastic and a little dead inside, Wednesday Addams investigates a murder spree while making new friends — and foes — at Nevermore Academy."
      },
      {
        title: "Money Heist",
        year: 2021,
        type: "series",
        duration: "5 Parts",
        genres: ["Crime", "Thriller", "Suspense"],
        categories: ["Trending Now", "Top 10 in India", "Action & Adventure"],
        isTrending: true,
        isTopTen: true,
        isNew: false,
        matchScore: 97,
        rating: "A",
        cast: ["Álvaro Morte", "Úrsula Corberó", "Itziar Ituño"],
        director: "Jesús Colmenar",
        description: "Eight thieves take hostages and lock themselves in the Royal Mint of Spain as a criminal mastermind manipulates the police to carry out his plan."
      },
      {
        title: "Black Mirror",
        year: 2023,
        type: "series",
        duration: "6 Seasons",
        genres: ["Sci-Fi", "Mystery", "Satire"],
        categories: ["Trending Now", "Award-Winning TV"],
        isTrending: true,
        isTopTen: false,
        isNew: false,
        matchScore: 92,
        rating: "A",
        cast: ["Aaron Paul", "Josh Hartnett", "Kate Mara"],
        director: "Charlie Brooker",
        description: "This sci-fi anthology series explores a twisted, high-tech near-future where humanity's greatest innovations and darkest instincts collide."
      },
      {
        title: "The Crown",
        year: 2023,
        type: "series",
        duration: "6 Seasons",
        genres: ["Drama", "Historical", "Biography"],
        categories: ["Top 10 in India", "Award-Winning TV", "Drama Series"],
        isTrending: false,
        isTopTen: true,
        isNew: false,
        matchScore: 94,
        rating: "U/A 16+",
        cast: ["Imelda Staunton", "Jonathan Pryce", "Lesley Manville"],
        director: "Peter Morgan",
        description: "Based on historical events, this dramatization tells the story of Queen Elizabeth II and the political and personal events that shaped her reign."
      },
      {
        title: "The Witcher",
        year: 2023,
        type: "series",
        duration: "3 Seasons",
        genres: ["Fantasy", "Action", "Drama"],
        categories: ["Top 10 in India", "Action & Adventure", "Drama Series"],
        isTrending: false,
        isTopTen: true,
        isNew: false,
        matchScore: 91,
        rating: "A",
        cast: ["Henry Cavill", "Anya Chalotra", "Freya Allan"],
        director: "Lauren Schmidt Hissrich",
        description: "Geralt of Rivia, a mutated monster-hunter for hire, journeys toward his destiny in a turbulent world where people often prove more wicked than beasts."
      },
      {
        title: "Dark",
        year: 2020,
        type: "series",
        duration: "3 Seasons",
        genres: ["Sci-Fi", "Mystery", "Thriller"],
        categories: ["Award-Winning TV", "Drama Series"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 95,
        rating: "A",
        cast: ["Louis Hofmann", "Oliver Masucci", "Jördis Triebel"],
        director: "Baran bo Odar",
        description: "A missing child sets four families on a frantic hunt for answers as they unearth a mind-bending mystery that spans three generations."
      },
      {
        title: "Narcos",
        year: 2017,
        type: "series",
        duration: "3 Seasons",
        genres: ["Crime", "Drama", "Biography"],
        categories: ["Trending Now", "Action & Adventure", "Drama Series"],
        isTrending: true,
        isTopTen: false,
        isNew: false,
        matchScore: 96,
        rating: "A",
        cast: ["Wagner Moura", "Boyd Holbrook", "Pedro Pascal"],
        director: "José Padilha",
        description: "The true-life story of the growth and spread of cocaine drug cartels across the globe and attendant efforts of law enforcement to meet them head on."
      },
      {
        title: "Peaky Blinders",
        year: 2022,
        type: "series",
        duration: "6 Seasons",
        genres: ["Crime", "Drama", "Historical"],
        categories: ["Trending Now", "Top 10 in India", "Award-Winning TV", "Drama Series"],
        isTrending: true,
        isTopTen: true,
        isNew: false,
        matchScore: 98,
        rating: "A",
        cast: ["Cillian Murphy", "Helen McCrory", "Paul Anderson"],
        director: "Anthony Byrne",
        description: "A notorious gang in 1919 Birmingham, England, is led by the fierce Tommy Shelby, a crime boss set on moving up in the world no matter the cost."
      },
      {
        title: "Breaking Bad",
        year: 2013,
        type: "series",
        duration: "5 Seasons",
        genres: ["Crime", "Drama", "Thriller"],
        categories: ["Trending Now", "Award-Winning TV", "Drama Series"],
        isTrending: true,
        isTopTen: false,
        isNew: false,
        matchScore: 99,
        rating: "A",
        cast: ["Bryan Cranston", "Aaron Paul", "Anna Gunn"],
        director: "Vince Gilligan",
        description: "A high school chemistry teacher diagnosed with inoperable lung cancer turns to manufacturing and selling methamphetamine with a former student."
      },
      {
        title: "Better Call Saul",
        year: 2022,
        type: "series",
        duration: "6 Seasons",
        genres: ["Crime", "Drama", "Comedy"],
        categories: ["Award-Winning TV", "Drama Series"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 97,
        rating: "A",
        cast: ["Bob Odenkirk", "Rhea Seehorn", "Jonathan Banks"],
        director: "Peter Gould",
        description: "The trials and tribulations of criminal lawyer Jimmy McGill in the years leading up to his fateful run-in with Walter White and Jesse Pinkman."
      },
      {
        title: "Lucifer",
        year: 2021,
        type: "series",
        duration: "6 Seasons",
        genres: ["Fantasy", "Crime", "Drama"],
        categories: ["Action & Adventure", "Drama Series"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 93,
        rating: "A",
        cast: ["Tom Ellis", "Lauren German", "Kevin Alejandro"],
        director: "Len Wiseman",
        description: "Bored and unhappy as the Lord of Hell, Lucifer Morningstar abandons his throne and retires to Los Angeles, where he teams up with an LAPD detective."
      },
      {
        title: "Manifest",
        year: 2023,
        type: "series",
        duration: "4 Seasons",
        genres: ["Mystery", "Sci-Fi", "Drama"],
        categories: ["Top 10 in India", "Drama Series"],
        isTrending: false,
        isTopTen: true,
        isNew: false,
        matchScore: 90,
        rating: "U/A 16+",
        cast: ["Melissa Roxburgh", "Josh Dallas", "J.R. Ramirez"],
        director: "Romeo Tirone",
        description: "When a commercial airliner inexplicably reappears after being missing for five years, its passengers must reintegrate into society while tracking warnings."
      },
      {
        title: "Sex Education",
        year: 2023,
        type: "series",
        duration: "4 Seasons",
        genres: ["Comedy", "Drama", "Teen"],
        categories: ["New Releases", "Drama Series"],
        isTrending: false,
        isTopTen: false,
        isNew: true,
        matchScore: 94,
        rating: "A",
        cast: ["Asa Butterfield", "Gillian Anderson", "Ncuti Gatwa"],
        director: "Laurie Nunn",
        description: "A teenage boy with a sex therapist mother teams up with a high school classmate to set up an underground sex therapy clinic at school."
      },
      {
        title: "The Queen's Gambit",
        year: 2020,
        type: "series",
        duration: "Limited Series",
        genres: ["Drama", "Historical", "Sports"],
        categories: ["Award-Winning TV", "Drama Series"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 96,
        rating: "A",
        cast: ["Anya Taylor-Joy", "Bill Camp", "Marielle Heller"],
        director: "Scott Frank",
        description: "Orphaned at the tender age of nine, prodigious introvert Beth Harmon discovers and masters the game of chess in 1960s USA."
      },
      {
        title: "Mindhunter",
        year: 2019,
        type: "series",
        duration: "2 Seasons",
        genres: ["Crime", "Drama", "Thriller"],
        categories: ["Award-Winning TV", "Drama Series"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 93,
        rating: "A",
        cast: ["Jonathan Groff", "Holt McCallany", "Anna Torv"],
        director: "David Fincher",
        description: "In the late 1970s, two FBI agents expand criminal science by delving into the psychology of murder and getting uneasily close to real-life monsters."
      },
      {
        title: "Ozark",
        year: 2022,
        type: "series",
        duration: "4 Seasons",
        genres: ["Crime", "Drama", "Thriller"],
        categories: ["Award-Winning TV", "Drama Series"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 95,
        rating: "A",
        cast: ["Jason Bateman", "Laura Linney", "Julia Garner"],
        director: "Jason Bateman",
        description: "A financial advisor drags his family from Chicago to the Missouri Ozarks, where he must launder $500 million in five years to appease a drug boss."
      },
      {
        title: "BoJack Horseman",
        year: 2020,
        type: "series",
        duration: "6 Seasons",
        genres: ["Animation", "Comedy", "Satire"],
        categories: ["Award-Winning TV"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 91,
        rating: "A",
        cast: ["Will Arnett", "Amy Sedaris", "Alison Brie"],
        director: "Raphael Bob-Waksberg",
        description: "Meet the most beloved sitcom horse of the '90s, 20 years later. He's a curmudgeon with a heart of... not quite gold, but something like copper."
      },
      {
        title: "Cobra Kai",
        year: 2024,
        type: "series",
        duration: "6 Seasons",
        genres: ["Action", "Drama", "Comedy"],
        categories: ["Trending Now", "New Releases", "Action & Adventure"],
        isTrending: true,
        isTopTen: false,
        isNew: true,
        matchScore: 94,
        rating: "U/A 16+",
        cast: ["Ralph Macchio", "William Zabka", "Courtney Henggeler"],
        director: "Jon Hurwitz",
        description: "Decades after the tournament that changed their lives, the rivalry between Johnny and Daniel reignites in this sequel to the Karate Kid films."
      },
      {
        title: "Extraction 2",
        year: 2023,
        type: "movie",
        duration: "2h 3m",
        genres: ["Action", "Thriller", "Suspense"],
        categories: ["Trending Now", "Top 10 in India", "Action & Adventure"],
        isTrending: true,
        isTopTen: true,
        isNew: false,
        matchScore: 96,
        rating: "A",
        cast: ["Chris Hemsworth", "Golshifteh Farahani", "Tornike Gogrichiani"],
        director: "Sam Hargrave",
        description: "Back from the brink of death, highly skilled commando Tyler Rake takes on another dangerous mission: extracting the family of a ruthless Georgian gangster."
      },
      {
        title: "Red Notice",
        year: 2021,
        type: "movie",
        duration: "1h 57m",
        genres: ["Action", "Comedy", "Crime"],
        categories: ["Action & Adventure"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 92,
        rating: "U/A 13+",
        cast: ["Dwayne Johnson", "Ryan Reynolds", "Gal Gadot"],
        director: "Rawson Marshall Thurber",
        description: "An FBI profiler pursuing the world's most wanted art thief becomes his reluctant partner in crime to catch an elusive crook who's always one step ahead."
      },
      {
        title: "The Gray Man",
        year: 2022,
        type: "movie",
        duration: "2h 9m",
        genres: ["Action", "Thriller", "Suspense"],
        categories: ["Action & Adventure"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 89,
        rating: "A",
        cast: ["Ryan Gosling", "Chris Evans", "Ana de Armas"],
        director: "Anthony Russo",
        description: "When a shadowy CIA agent uncovers agency secrets, he triggers a global manhunt by assassins, led by a sociopathic former colleague."
      },
      {
        title: "Glass Onion: A Knives Out Mystery",
        year: 2022,
        type: "movie",
        duration: "2h 19m",
        genres: ["Mystery", "Comedy", "Drama"],
        categories: ["New Releases"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 95,
        rating: "U/A 13+",
        cast: ["Daniel Craig", "Edward Norton", "Janelle Monáe"],
        director: "Rian Johnson",
        description: "World-famous detective Benoit Blanc heads to Greece to peel back the layers of a mystery involving a tech billionaire and his eclectic crew of friends."
      },
      {
        title: "Bird Box",
        year: 2018,
        type: "movie",
        duration: "2h 4m",
        genres: ["Sci-Fi", "Horror", "Drama"],
        categories: ["Action & Adventure"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 90,
        rating: "A",
        cast: ["Sandra Bullock", "Trevante Rhodes", "John Malkovich"],
        director: "Susanne Bier",
        description: "Five years after an ominous unseen presence drives most of society to suicide, a survivor and her two children desperate search for safety."
      },
      {
        title: "All of Us Are Dead",
        year: 2022,
        type: "series",
        duration: "1 Season",
        genres: ["Horror", "Action", "Teen"],
        categories: ["Top 10 in India", "Action & Adventure"],
        isTrending: false,
        isTopTen: true,
        isNew: false,
        matchScore: 93,
        rating: "A",
        cast: ["Park Ji-hu", "Yoon Chan-young", "Cho Yi-hyun"],
        director: "Lee JQ",
        description: "A high school becomes ground zero for a zombie virus outbreak. Trapped students must fight their way out — or turn into one of the rabid infected."
      },
      {
        title: "Heartstopper",
        year: 2024,
        type: "series",
        duration: "3 Seasons",
        genres: ["Romance", "Drama", "Teen"],
        categories: ["Trending Now", "New Releases", "Drama Series"],
        isTrending: true,
        isTopTen: false,
        isNew: true,
        matchScore: 97,
        rating: "U/A 13+",
        cast: ["Kit Connor", "Joe Locke", "William Gao"],
        director: "Euros Lyn",
        description: "Teens Charlie and Nick discover their unlikely friendship might be something more as they navigate school, love and young adulthood."
      },
      {
        title: "Elite",
        year: 2024,
        type: "series",
        duration: "8 Seasons",
        genres: ["Drama", "Crime", "Teen"],
        categories: ["New Releases", "Drama Series"],
        isTrending: false,
        isTopTen: false,
        isNew: true,
        matchScore: 88,
        rating: "A",
        cast: ["Itzan Escamilla", "Miguel Bernardeau", "Álvaro Rico"],
        director: "Carlos Montero",
        description: "When three working-class teens enroll in an exclusive Spanish private school, the clash between them and the wealthy students leads to murder."
      },
      {
        title: "The Irishman",
        year: 2019,
        type: "movie",
        duration: "3h 29m",
        genres: ["Crime", "Drama", "Biography"],
        categories: ["Award-Winning TV", "Drama Series"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 94,
        rating: "A",
        cast: ["Robert De Niro", "Al Pacino", "Joe Pesci"],
        director: "Martin Scorsese",
        description: "Hitman Frank Sheeran looks back at the secrets he kept as a loyal member of the Bufalino crime family in this acclaimed Martin Scorsese film."
      },
      {
        title: "Roma",
        year: 2018,
        type: "movie",
        duration: "2h 15m",
        genres: ["Drama", "Art House"],
        categories: ["Award-Winning TV", "Drama Series"],
        isTrending: false,
        isTopTen: false,
        isNew: false,
        matchScore: 91,
        rating: "A",
        cast: ["Yalitza Aparicio", "Marina de Tavira", "Diego Cortina Autrey"],
        director: "Alfonso Cuarón",
        description: "Academy Award-winner Alfonso Cuarón delivers a vivid, emotional portrait of a domestic worker's journey set against domestic and political turmoil in 1970s Mexico."
      }
    ];

    // Map seed objects to save into DB
    const finalContent = SEED_CONTENT.map(item => {
      const slug = item.title.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

      return {
        ...item,
        slug,
        thumbnailUrl: `https://picsum.photos/seed/${slug}/400/225`,
        posterUrl: `https://picsum.photos/seed/${slug}-p/300/450`,
        uploadStatus: 'pending',
        createdAt: new Date()
      };
    });

    await Content.insertMany(finalContent);
    console.log('Successfully seeded 30 movie/show records into database.');

  } catch (error) {
    console.error('Seeding database failed:', error.message);
  }
}

// Start database connection and then launch express server
connectDB().then(() => {
  seedDatabase().then(() => {
    app.listen(PORT, () => {
      console.log(`Netflix Clone Express backend running on port ${PORT}`);
      // Seed sample videos in background
      seedSampleVideos().catch(err => {
        console.error('Background video seeding failed:', err);
      });
    });
  });
});
