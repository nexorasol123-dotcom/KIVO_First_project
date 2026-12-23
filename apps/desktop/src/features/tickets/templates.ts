export type TicketLanguage = "en" | "si";
export type TicketFont = "sinhala" | "abhaya";
export type TicketTemplate = {
  id: string;
  name: string;
  category: string;
  title: string;
  organizer: string;
  schedule: string;
  venue: string;
  admission: string;
  background: string;
  ink: string;
  accent: string;
  motif: "rings" | "frame" | "grid" | "lines" | "sun" | "rays" | "diamonds" | "waves" | "dots";
  layout?: "centered" | "split";
  language?: TicketLanguage;
  font?: TicketFont;
};

function ticket(
  id: string,
  category: string,
  [name, title, organizer, schedule, venue, admission]: [string, string, string, string, string, string],
  [background, ink, accent, motif, layout]: [string, string, string, TicketTemplate["motif"], TicketTemplate["layout"]?],
  language: TicketLanguage = "en",
): TicketTemplate {
  return { id, name, category, title, organizer, schedule, venue, admission, background, ink, accent, motif, layout, language,
    font: language === "si" && motif === "frame" ? "abhaya" : "sinhala" };
}

export const ticketTemplates = [
  ticket("after-dark", "Music", ["After Dark", "After Dark Live", "Midnight Sessions", "Saturday · 7:30 PM", "The Warehouse", "General entry"], ["#18122b", "#fbf1ff", "#d49cfa", "rings"]),
  ticket("golden-draw", "Raffle", ["Golden Draw", "Grand Raffle", "Community Fundraiser", "Sunday · 5:00 PM", "Town Hall", "Draw entry"], ["#fbf2d9", "#3c2117", "#914326", "frame"]),
  ticket("the-summit", "Conference", ["The Summit", "Creative Summit", "The Creators Collective", "Friday · 9:00 AM", "Convention Centre", "Delegate pass"], ["#122e54", "#f3f8ff", "#7ce7fb", "grid"]),
  ticket("match-day", "Sports", ["Match Day", "City League Finals", "City Sports Club", "Saturday · 3:00 PM", "Central Grounds", "Stand entry"], ["#0d3d34", "#ecfff5", "#bff184", "lines"]),
  ticket("the-opening", "Community", ["The Opening", "Opening Night", "The Gallery", "Thursday · 6:00 PM", "Studio Hall", "Admit one"], ["#f7e6e1", "#43232d", "#973d55", "frame"]),
  ticket("sunset-pass", "Festival", ["Sunset Pass", "Sunset Festival", "Outdoor Weekender", "Sunday · 4:00 PM", "Lakeside Park", "Day pass"], ["#f9ddb4", "#572618", "#a24621", "sun"]),

  ticket("blue-note", "Music", ["Blue Note", "Jazz Under Lights", "River Jazz Ensemble", "Friday · 8:00 PM", "The Listening Room", "Reserved seat"], ["#11354a", "#ecfbff", "#f1be72", "waves", "split"]),
  ticket("acoustic-room", "Music", ["Acoustic Room", "Strings & Stories", "Acoustic Collective", "Sunday · 6:30 PM", "Courtyard Stage", "Admit one"], ["#f3efe2", "#303629", "#566528", "waves", "centered"]),
  ticket("lucky-eight", "Raffle", ["Lucky Eight", "Community Prize Draw", "Neighbourhood Fund", "Saturday · 6:00 PM", "Market Square", "Draw entry"], ["#fee6dc", "#55241f", "#a83230", "diamonds", "centered"]),
  ticket("silver-chance", "Raffle", ["Silver Chance", "Fundraising Draw", "Volunteer Association", "Sunday · 4:30 PM", "Community Hall", "Draw entry"], ["#263143", "#f6f7fa", "#b7cedc", "dots", "split"]),
  ticket("curtain-call", "Theatre", ["Curtain Call", "The Last Act", "Little Stage Players", "Friday · 7:00 PM", "Black Box Theatre", "Reserved seat"], ["#421b2d", "#fff0df", "#e9a973", "rays", "centered"]),
  ticket("matinee", "Theatre", ["Matinee", "Sunday Stage", "Afternoon Players", "Sunday · 2:00 PM", "Studio Theatre", "Admit one"], ["#f3dfec", "#412040", "#853569", "frame", "split"]),
  ticket("silver-screen", "Cinema", ["Silver Screen", "Midnight Shorts", "Independent Film Club", "Saturday · 9:00 PM", "Screen One", "Admit one"], ["#171f2b", "#e7f4ff", "#96bad9", "grid", "centered"]),
  ticket("courtyard-cinema", "Cinema", ["Courtyard Cinema", "Films Under Stars", "Open Air Cinema", "Friday · 7:30 PM", "The Courtyard", "Outdoor seat"], ["#31264e", "#fdf0ff", "#d6a4ee", "dots", "split"]),
  ticket("makers-table", "Workshop", ["Makers' Table", "Printmaking Lab", "The Makers' Guild", "Saturday · 10:00 AM", "Workshop Room", "Participant"], ["#e1ede0", "#253a29", "#46693f", "grid", "split"]),
  ticket("design-lab", "Workshop", ["Design Lab", "Ideas Into Type", "Type Workshop", "Sunday · 9:30 AM", "Room Two", "Workshop pass"], ["#fff0bc", "#3d2b16", "#765219", "diamonds", "centered"]),
  ticket("campus-pass", "School", ["Campus Pass", "School Open Day", "School Events Committee", "Saturday · 9:00 AM", "Main Campus", "Visitor pass"], ["#eeeaff", "#30245a", "#514197", "lines", "split"]),
  ticket("night-market", "Food & Drink", ["Night Market", "Tastes After Dusk", "Local Food Collective", "Friday · 6:00 PM", "Market Courtyard", "Tasting pass"], ["#422b20", "#fff2dc", "#fac27b", "waves", "centered"]),
  ticket("harvest-table", "Food & Drink", ["Harvest Table", "Seasonal Tasting", "The Kitchen Garden", "Sunday · 12:30 PM", "Garden Terrace", "Tasting pass"], ["#f4e5c8", "#382919", "#756025", "sun", "split"]),
  ticket("show-floor", "Expo", ["Show Floor", "Independent Makers Expo", "Makers Network", "Saturday · 11:00 AM", "Exhibition Pavilion", "Expo pass"], ["#0f5556", "#efffff", "#a8f0d9", "grid", "centered"]),
  ticket("pearl-evening", "Gala", ["Pearl Evening", "Annual Benefit Dinner", "Friends of the Arts", "Saturday · 7:00 PM", "Pearl Ballroom", "Dinner seat"], ["#eadfe7", "#392539", "#845078", "diamonds", "centered"]),
  ticket("race-line", "Sports", ["Race Line", "Community Run", "Runners Collective", "Sunday · 6:00 AM", "Lake Trail", "Runner entry"], ["#203849", "#f1fff4", "#c5f078", "lines", "split"]),
  ticket("island-social", "Party", ["Island Social", "Rooftop Social", "Weekend Collective", "Saturday · 7:00 PM", "Rooftop Terrace", "Guest entry"], ["#ffebec", "#4f233c", "#ac3c73", "rays", "split"]),
  ticket("culture-pass", "Culture", ["Culture Pass", "Stories Across Town", "Local Heritage Society", "Sunday · 10:00 AM", "Heritage Centre", "Visitor pass"], ["#dfe9ea", "#253743", "#3d6775", "frame", "centered"]),

  ticket("sanda-gee", "Music", ["සඳ ගී", "සඳ ගී ප්‍රසංගය", "සංගීත කවය", "සෙනසුරාදා · ප.ව. 7.00", "නගර ශාලාව", "ප්‍රවේශ පත"], ["#191e43", "#edf1ff", "#bdbdff", "rings", "centered"], "si"),
  ticket("wasana", "Raffle", ["වාසනා", "වාසනා දිනුම් ඇදීම", "සුබසාධක සමිතිය", "ඉරිදා · ප.ව. 5.00", "ප්‍රජා ශාලාව", "දිනුම් පත"], ["#fff1c9", "#3f2c11", "#8b591d", "frame", "centered"], "si"),
  ticket("vedika", "Theatre", ["වේදිකා", "වේදිකා නාට්‍ය සන්ධ්‍යාව", "නාට්‍ය කලා කවය", "සිකුරාදා · ප.ව. 6.30", "කලා ශාලාව", "ආසන ප්‍රවේශය"], ["#50243a", "#fff2da", "#e9bd78", "rays", "split"], "si"),
  ticket("ruwa", "Cinema", ["රූ රැයක්", "කෙටි චිත්‍රපට දැක්ම", "චිත්‍රපට කවය", "සෙනසුරාදා · ප.ව. 8.00", "ප්‍රදර්ශන ශාලාව", "ප්‍රවේශ පත"], ["#24344a", "#f3f9ff", "#8cd9ed", "grid", "centered"], "si"),
  ticket("kala-heda", "Workshop", ["කලා හැඩ", "කලා වැඩමුළුව", "නිර්මාණ කවය", "ඉරිදා · පෙ.ව. 9.00", "වැඩමුළු ශාලාව", "සහභාගි පත"], ["#ebead9", "#363826", "#68772f", "diamonds", "split"], "si"),
  ticket("viduhala", "School", ["විදුහල", "පාසල් විවෘත දිනය", "පාසල් සංවර්ධන සමිතිය", "සෙනසුරාදා · පෙ.ව. 8.30", "පාසල් පරිශ්‍රය", "අමුත්තන් සඳහා"], ["#dcecf8", "#233752", "#385f93", "lines", "centered"], "si"),
  ticket("avurudu", "Festival", ["අවුරුදු උළෙල", "සිංහල අවුරුදු උළෙල", "ගම්වාසී එකමුතුව", "ඉරිදා · පෙ.ව. 9.00", "ගමේ ක්‍රීඩා පිටිය", "දින ප්‍රවේශය"], ["#ffe4c7", "#57271c", "#a14c28", "sun", "centered"], "si"),
  ticket("krida", "Sports", ["ක්‍රීඩා මංසල", "වාර්ෂික ක්‍රීඩා උළෙල", "ක්‍රීඩා සමාජය", "සිකුරාදා · ප.ව. 3.00", "මධ්‍යම ක්‍රීඩාංගණය", "ප්‍රේක්ෂක පත"], ["#12463d", "#f3fff2", "#d6f59b", "lines", "split"], "si"),
  ticket("rasa", "Food & Drink", ["රස මංගල්‍යය", "දේශීය ආහාර උළෙල", "දේශීය ආහාර එකමුතුව", "සෙනසුරාදා · ප.ව. 4.00", "වෙළෙඳ චතුරස්‍රය", "රස බැලීමේ පත"], ["#f6e0c0", "#4e2b19", "#926023", "waves", "split"], "si"),
  ticket("sanskruthi", "Culture", ["සංස්කෘති", "සංස්කෘතික උළෙල", "උරුමය කලා කවය", "ඉරිදා · ප.ව. 4.00", "සංස්කෘතික මධ්‍යස්ථානය", "ප්‍රවේශ පත"], ["#f2dce4", "#462838", "#8e4364", "frame", "centered"], "si"),
  ticket("sahana", "Charity", ["සහන", "සහන අරමුදල් සන්ධ්‍යාව", "ස්වේච්ඡා සේවා කණ්ඩායම", "සෙනසුරාදා · ප.ව. 6.00", "ප්‍රජා ශාලාව", "දායකත්ව පත"], ["#e4eedc", "#293c2a", "#567143", "dots", "split"], "si"),
  ticket("navodaya", "Expo", ["නවෝදය", "නව නිපැයුම් ප්‍රදර්ශනය", "තරුණ නිර්මාණ කවය", "සිකුරාදා · පෙ.ව. 10.00", "ප්‍රදර්ශන මධ්‍යස්ථානය", "නරඹන්නන් සඳහා"], ["#292451", "#f3efff", "#bea9f7", "grid", "split"], "si"),
];

export const ticketCategories = [...new Set(ticketTemplates.map(({ category }) => category))].sort();
