import type {
  CompetitionId,
  CompetitionInfo,
  KitVariant,
  MasterLeagueSave,
  StandingRow,
  TeamKit,
  TransferTarget,
} from './types';

export const COMPETITIONS: CompetitionInfo[] = [
  // Europe Domestic (Full Top-Flight Rosters)
  { id: 'alemao', name: 'Liga Alemã', region: 'EUROPA', type: 'LEAGUE', accent: '#EF4444' },
  { id: 'espanhol', name: 'Liga Espanhola', region: 'EUROPA', type: 'LEAGUE', accent: '#F59E0B' },
  { id: 'ingles', name: 'Liga Inglesa', region: 'EUROPA', type: 'LEAGUE', accent: '#A855F7' },
  { id: 'italiano', name: 'Liga Italiana', region: 'EUROPA', type: 'LEAGUE', accent: '#3B82F6' },
  { id: 'portugues', name: 'Liga Portuguesa', region: 'EUROPA', type: 'LEAGUE', accent: '#10B981' },
  { id: 'holandes', name: 'Liga Holandesa', region: 'EUROPA', type: 'LEAGUE', accent: '#F97316' },
  // South America Domestic (Full Top-Flight Rosters)
  { id: 'brasileiro', name: 'Liga Brasileira', region: 'AMÉRICA DO SUL', type: 'LEAGUE', accent: '#22C55E' },
  { id: 'argentino', name: 'Liga Argentina', region: 'AMÉRICA DO SUL', type: 'LEAGUE', accent: '#38BDF8' },
  { id: 'chileno', name: 'Liga Chilena', region: 'AMÉRICA DO SUL', type: 'LEAGUE', accent: '#EF4444' },
  { id: 'colombiano', name: 'Liga Colombiana', region: 'AMÉRICA DO SUL', type: 'LEAGUE', accent: '#EAB308' },
  { id: 'equatoriano', name: 'Liga Equatoriana', region: 'AMÉRICA DO SUL', type: 'LEAGUE', accent: '#FACC15' },
  { id: 'boliviano', name: 'Liga Boliviana', region: 'AMÉRICA DO SUL', type: 'LEAGUE', accent: '#16A34A' },
  // Continental Tournaments (Full 32 / 36 Club Pools)
  { id: 'libertadores', name: 'Libertadores', region: 'CONTINENTAL', type: 'TOURNAMENT', accent: '#F5B700' },
  { id: 'sudamericana', name: 'Sudamericana', region: 'CONTINENTAL', type: 'TOURNAMENT', accent: '#38BDF8' },
  { id: 'champions', name: 'Champions', region: 'CONTINENTAL', type: 'TOURNAMENT', accent: '#60A5FA' },
  { id: 'europa', name: 'Europa League', region: 'CONTINENTAL', type: 'TOURNAMENT', accent: '#FB923C' },
  // National Teams (50 Seleções)
  { id: 'selecoes', name: 'Seleções Nacionais', region: 'SELEÇÕES', type: 'TOURNAMENT', accent: '#F5B700' },
];

type RosterTuple = TeamKit['playerNames'];

type RawClub = [
  string, // id
  string, // name
  string, // shortName
  string, // city
  CompetitionId,
  number, // rating
  string, // primary
  string, // secondary
  TeamKit['stripe'],
  string, // shorts
  string, // socks
  string, // gkColor
  string, // numberColor
  RosterTuple?, // optional explicit 11-player roster
];

const REGIONAL_SURNAMES: Record<string, string[]> = {
  alemao: ['Müller', 'Schmidt', 'Weber', 'Becker', 'Wagner', 'Hoffmann', 'Schäfer', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf', 'Neumann', 'Schwarz', 'Braun', 'Krüger', 'Hartmann', 'Lange', 'Werner', 'Krause', 'Vogel', 'Köhler'],
  espanhol: ['García', 'Martínez', 'López', 'Sánchez', 'Pérez', 'Gómez', 'Ruiz', 'Hernández', 'Díaz', 'Moreno', 'Muñoz', 'Álvarez', 'Romero', 'Navarro', 'Torres', 'Domínguez', 'Vázquez', 'Ramos', 'Gil', 'Serrano', 'Molina', 'Castro'],
  ingles: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Taylor', 'Davies', 'Wilson', 'Evans', 'Thomas', 'Roberts', 'Walker', 'Wright', 'Thompson', 'White', 'Hughes', 'Edwards', 'Green', 'Hall', 'Lewis', 'Clarke', 'Baker'],
  italiano: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Mancini', 'Costa', 'Giordano', 'Rizzo', 'Lombardi', 'Moretti', 'Barbieri', 'Fontana'],
  portugues: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Jesus', 'Sousa', 'Fernandes', 'Gonçalves', 'Gomes', 'Lopes', 'Marques', 'Alves', 'Almeida', 'Ribeiro', 'Pinto', 'Carvalho', 'Teixeira', 'Mendes'],
  holandes: ['De Jong', 'Jansen', 'De Vries', 'Van Dijk', 'Bakker', 'Janssen', 'Visser', 'Smit', 'Meijer', 'De Boer', 'Mulder', 'De Groot', 'Bos', 'Vos', 'Peters', 'Hendriks', 'Van Dijk', 'Dekker', 'Brouwer', 'De Wit', 'Dijkstra', 'Smits'],
  brasileiro: ['Lucas', 'Gabriel', 'Matheus', 'Rafael', 'Bruno', 'Pedro', 'Guilherme', 'Thiago', 'Felipe', 'Gustavo', 'Eduardo', 'Diego', 'Henrique', 'Danilo', 'André', 'Igor', 'Caio', 'Vitor', 'Léo', 'Wesley', 'Rony', 'Samuel'],
  argentino: ['González', 'Rodríguez', 'Fernández', 'Gómez', 'López', 'Díaz', 'Martínez', 'Pérez', 'Romero', 'Sánchez', 'Torres', 'Álvarez', 'Ruiz', 'Ramírez', 'Flores', 'Acosta', 'Benítez', 'Medina', 'Herrera', 'Suárez', 'Aguirre', 'Gutiérrez'],
  chileno: ['González', 'Muñoz', 'Rojas', 'Díaz', 'Pérez', 'Soto', 'Contreras', 'Silva', 'Martínez', 'Sepúlveda', 'Morales', 'Fuentes', 'Hernández', 'Torres', 'Araya', 'Flores', 'Espinoza', 'Valdés', 'Castillo', 'Tapia', 'Reyes', 'Núñez'],
  colombiano: ['Rodríguez', 'Gómez', 'González', 'Martínez', 'García', 'López', 'Hernández', 'Sánchez', 'Ramírez', 'Pérez', 'Díaz', 'Muñoz', 'Rojas', 'Moreno', 'Jiménez', 'Vargas', 'Torres', 'Castro', 'Ríos', 'Ospina', 'Arias', 'Salazar'],
  equatoriano: ['Zambrano', 'Mendoza', 'Vera', 'Paredes', 'Caicedo', 'Quintero', 'Cevallos', 'Preciado', 'Mena', 'Estupiñán', 'Plata', 'Sarmiento', 'Valencia', 'Méndez', 'Páez', 'Hurtado', 'Ordóñez', 'Castillo', 'Corozo', 'Reasco', 'Romo', 'Ortiz'],
  boliviano: ['Chávez', 'Justiniano', 'Saucedo', 'Bejarano', 'Haquín', 'Sagredo', 'Villarroel', 'Algarañaz', 'Vaca', 'Terceros', 'Quinteros', 'Fernández', 'Ramallo', 'Viscarra', 'Lampe', 'Cuéllar', 'Arce', 'Ribera', 'Guzmán', 'Paz', 'Roca', 'Flores'],
};

function generateRoster(leagueId: CompetitionId, seedText: string): RosterTuple {
  const pool = REGIONAL_SURNAMES[leagueId] ?? REGIONAL_SURNAMES.brasileiro;
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  const names: string[] = [];
  const used = new Set<string>();
  for (let slot = 0; slot < 11; slot++) {
    let idx = (hash + slot * 7) % pool.length;
    while (used.has(pool[idx])) idx = (idx + 1) % pool.length;
    used.add(pool[idx]);
    names.push(pool[idx]);
  }
  return names as RosterTuple;
}

const RAW_CLUBS: RawClub[] = [
  // ==================== LIGA ALEMÃ — BUNDESLIGA (18 clubes) ====================
  ['bayern', 'FC Bayern', 'BAY', 'Munique', 'alemao', 90, '#DC143C', '#FFFFFF', 'SOLID', '#DC143C', '#DC143C', '#0EA5E9', '#FFFFFF', ['Neuer', 'Kimmich', 'Upamec.', 'Kim', 'Davies', 'Palhinha', 'Goretz.', 'Musiala', 'Olise', 'Kane', 'Coman']],
  ['leverkusen', 'Bayer Leverkusen', 'B04', 'Leverkusen', 'alemao', 87, '#B91C1C', '#111827', 'HORIZONTAL', '#111827', '#111827', '#38BDF8', '#FFFFFF', ['Hradecky', 'Frimpong', 'Tah', 'Tapsoba', 'Grimaldo', 'Xhaka', 'Palacios', 'Wirtz', 'Hofmann', 'Boniface', 'Adli']],
  ['dortmund', 'Borussia Dortmund', 'BVB', 'Dortmund', 'alemao', 84, '#FACC15', '#14171A', 'SOLID', '#14171A', '#FACC15', '#22C55E', '#14171A', ['Kobel', 'Ryerson', 'Anton', 'Schlott.', 'Benseb.', 'Can', 'Sabitzer', 'Brandt', 'Adeyemi', 'Guirassy', 'Gittens']],
  ['leipzig', 'RB Leipzig', 'RBL', 'Leipzig', 'alemao', 83, '#F8FAFC', '#DC2626', 'SOLID', '#DC2626', '#F8FAFC', '#1E3A8A', '#DC2626', ['Gulacsi', 'Henrichs', 'Orban', 'Lukeba', 'Raum', 'Haidara', 'Kampl', 'Simons', 'Baumg.', 'Sesko', 'Openda']],
  ['stuttgart', 'VfB Stuttgart', 'VFB', 'Stuttgart', 'alemao', 81, '#F8FAFC', '#DC2626', 'HORIZONTAL', '#F8FAFC', '#F8FAFC', '#10B981', '#111827', ['Nübel', 'Vagnoman', 'Chabot', 'Rouault', 'Mittel.', 'Karazor', 'Stiller', 'Millot', 'Leweling', 'Undav', 'Führich']],
  ['frankfurt', 'Eintracht Frankfurt', 'SGE', 'Frankfurt', 'alemao', 80, '#111827', '#DC2626', 'VERTICAL', '#111827', '#111827', '#EAB308', '#FFFFFF', ['Trapp', 'Kristen.', 'Koch', 'Tuta', 'Theate', 'Skhiri', 'Larsson', 'Götze', 'Knauff', 'Marmoush', 'Ekitike']],
  ['wolfsburg', 'VfL Wolfsburg', 'WOB', 'Wolfsburg', 'alemao', 77, '#22C55E', '#FFFFFF', 'SOLID', '#FFFFFF', '#22C55E', '#F97316', '#FFFFFF'],
  ['freiburg', 'SC Freiburg', 'SCF', 'Friburgo', 'alemao', 78, '#DC2626', '#111827', 'VERTICAL', '#111827', '#DC2626', '#0EA5E9', '#FFFFFF'],
  ['hoffenheim', 'TSG Hoffenheim', 'TSG', 'Sinsheim', 'alemao', 76, '#1D4ED8', '#FFFFFF', 'SOLID', '#1D4ED8', '#1D4ED8', '#EAB308', '#FFFFFF'],
  ['gladbach', 'B. Mönchengladbach', 'BMG', 'Mönchengladbach', 'alemao', 76, '#F8FAFC', '#111827', 'SOLID', '#F8FAFC', '#111827', '#22C55E', '#111827'],
  ['bremen', 'Werder Bremen', 'SVW', 'Bremen', 'alemao', 76, '#15803D', '#FFFFFF', 'SOLID', '#FFFFFF', '#15803D', '#F59E0B', '#FFFFFF'],
  ['unionberlin', 'Union Berlin', 'FCU', 'Berlim', 'alemao', 76, '#DC2626', '#F8FAFC', 'VERTICAL', '#DC2626', '#DC2626', '#10B981', '#FFFFFF'],
  ['augsburg', 'FC Augsburg', 'FCA', 'Augsburgo', 'alemao', 74, '#F8FAFC', '#DC2626', 'SOLID', '#F8FAFC', '#F8FAFC', '#2563EB', '#DC2626'],
  ['mainz', 'Mainz 05', 'M05', 'Mainz', 'alemao', 75, '#B91C1C', '#FFFFFF', 'SOLID', '#FFFFFF', '#B91C1C', '#22C55E', '#FFFFFF'],
  ['bochum', 'VfL Bochum', 'BOC', 'Bochum', 'alemao', 72, '#1E3A8A', '#FFFFFF', 'SOLID', '#1E3A8A', '#1E3A8A', '#F97316', '#FFFFFF'],
  ['heidenheim', 'FC Heidenheim', 'FCH', 'Heidenheim', 'alemao', 74, '#DC2626', '#1E3A8A', 'SOLID', '#1E3A8A', '#DC2626', '#10B981', '#FFFFFF'],
  ['stpauli', 'FC St. Pauli', 'STP', 'Hamburgo', 'alemao', 72, '#5C3A21', '#FFFFFF', 'SOLID', '#5C3A21', '#5C3A21', '#0EA5E9', '#FFFFFF'],
  ['kiel', 'Holstein Kiel', 'KSV', 'Kiel', 'alemao', 71, '#2563EB', '#DC2626', 'SOLID', '#FFFFFF', '#DC2626', '#22C55E', '#FFFFFF'],

  // ==================== LIGA ESPANHOLA — LA LIGA (20 clubes) ====================
  ['realmadrid', 'Real Madrid', 'RMA', 'Madrid', 'espanhol', 93, '#F8FAFC', '#F5C400', 'SOLID', '#F8FAFC', '#F8FAFC', '#10B981', '#111827', ['Courtois', 'Carvajal', 'Militão', 'Rüdiger', 'Mendy', 'Tchouam.', 'Valverde', 'Belling.', 'Rodrygo', 'Mbappé', 'Vini Jr']],
  ['barcelona', 'FC Barcelona', 'BAR', 'Barcelona', 'espanhol', 91, '#1D4ED8', '#B91C1C', 'VERTICAL', '#1D4ED8', '#1D4ED8', '#FACC15', '#F5C400', ['Ter Steg.', 'Koundé', 'Cubarsí', 'Araújo', 'Balde', 'Casadó', 'Pedri', 'Olmo', 'Yamal', 'Lewand.', 'Raphinha']],
  ['atletico', 'Atlético Madrid', 'ATM', 'Madrid', 'espanhol', 86, '#DC2626', '#F8FAFC', 'VERTICAL', '#1E3A8A', '#DC2626', '#22C55E', '#1E3A8A', ['Oblak', 'Molina', 'Giménez', 'Le Norm.', 'Galán', 'Koke', 'De Paul', 'Gallag.', 'Griezm.', 'Alvarez', 'Lino']],
  ['bilbao', 'Athletic Club', 'ATH', 'Bilbao', 'espanhol', 82, '#DC2626', '#F8FAFC', 'VERTICAL', '#111827', '#111827', '#10B981', '#111827', ['Simón', 'De Marc.', 'Vivian', 'Paredes', 'Berch.', 'Ruiz', 'Prados', 'Sancet', 'I.Will.', 'Guruz.', 'N.Will.']],
  ['sociedad', 'Real Sociedad', 'RSO', 'San Sebastián', 'espanhol', 81, '#2563EB', '#F8FAFC', 'VERTICAL', '#F8FAFC', '#2563EB', '#F59E0B', '#FFFFFF', ['Remiro', 'Aramb.', 'Zubeldia', 'Aguerd', 'Muñoz', 'Zubim.', 'Sučić', 'Méndez', 'Kubo', 'Oyarz.', 'Barren.']],
  ['sevilla', 'Sevilla FC', 'SEV', 'Sevilha', 'espanhol', 79, '#F8FAFC', '#DC2626', 'SOLID', '#F8FAFC', '#111827', '#0EA5E9', '#DC2626', ['Nyland', 'Carmona', 'Badé', 'Salas', 'Pedrosa', 'Gudelj', 'Lokonga', 'Saúl', 'Lukebak.', 'Isaac', 'Ejuke']],
  ['betis', 'Real Betis', 'BET', 'Sevilha', 'espanhol', 80, '#15803D', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#15803D', '#F97316', '#FFFFFF'],
  ['villarreal', 'Villarreal CF', 'VIL', 'Vila-real', 'espanhol', 81, '#FACC15', '#1E3A8A', 'SOLID', '#FACC15', '#FACC15', '#22C55E', '#1E3A8A'],
  ['valencia', 'Valencia CF', 'VAL', 'Valência', 'espanhol', 77, '#F8FAFC', '#111827', 'SOLID', '#111827', '#F8FAFC', '#0EA5E9', '#111827'],
  ['girona', 'Girona FC', 'GIR', 'Girona', 'espanhol', 80, '#DC2626', '#FFFFFF', 'VERTICAL', '#1D4ED8', '#DC2626', '#10B981', '#FFFFFF'],
  ['osasuna', 'CA Osasuna', 'OSA', 'Pamplona', 'espanhol', 76, '#B91C1C', '#1E3A8A', 'SOLID', '#1E3A8A', '#111827', '#FACC15', '#FFFFFF'],
  ['celta', 'Celta de Vigo', 'CEL', 'Vigo', 'espanhol', 76, '#7DD3FC', '#FFFFFF', 'SOLID', '#FFFFFF', '#7DD3FC', '#22C55E', '#1E3A8A'],
  ['mallorca', 'RCD Mallorca', 'MLL', 'Palma', 'espanhol', 76, '#DC2626', '#111827', 'SOLID', '#111827', '#DC2626', '#0EA5E9', '#FFFFFF'],
  ['getafe', 'Getafe CF', 'GET', 'Getafe', 'espanhol', 75, '#1D4ED8', '#FFFFFF', 'SOLID', '#1D4ED8', '#1D4ED8', '#EAB308', '#FFFFFF'],
  ['rayo', 'Rayo Vallecano', 'RAY', 'Madrid', 'espanhol', 75, '#F8FAFC', '#DC2626', 'SASH', '#F8FAFC', '#F8FAFC', '#10B981', '#DC2626'],
  ['alaves', 'Deportivo Alavés', 'ALA', 'Vitória', 'espanhol', 74, '#1D4ED8', '#FFFFFF', 'VERTICAL', '#1D4ED8', '#FFFFFF', '#F97316', '#FFFFFF'],
  ['laspalmas', 'UD Las Palmas', 'LPA', 'Las Palmas', 'espanhol', 74, '#FACC15', '#1D4ED8', 'SOLID', '#1D4ED8', '#FACC15', '#22C55E', '#1D4ED8'],
  ['espanyol', 'RCD Espanyol', 'ESP', 'Barcelona', 'espanhol', 73, '#2563EB', '#FFFFFF', 'VERTICAL', '#2563EB', '#FFFFFF', '#F59E0B', '#111827'],
  ['leganes', 'CD Leganés', 'LEG', 'Leganés', 'espanhol', 72, '#2563EB', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#2563EB', '#10B981', '#111827'],
  ['valladolid', 'Real Valladolid', 'VLL', 'Valladolid', 'espanhol', 72, '#7E22CE', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#7E22CE', '#EAB308', '#FFFFFF'],

  // ==================== LIGA INGLESA — PREMIER LEAGUE (20 clubes) ====================
  ['mancity', 'Manchester City', 'MCI', 'Manchester', 'ingles', 92, '#38BDF8', '#FFFFFF', 'SOLID', '#FFFFFF', '#38BDF8', '#F97316', '#0F172A', ['Ederson', 'Walker', 'Stones', 'Dias', 'Gvardiol', 'Rodri', 'Kovačić', 'De Bruyne', 'Bernardo', 'Haaland', 'Foden']],
  ['liverpool', 'Liverpool FC', 'LIV', 'Liverpool', 'ingles', 90, '#C81E2B', '#FFFFFF', 'SOLID', '#C81E2B', '#C81E2B', '#14B8A6', '#FFFFFF', ['Alisson', 'Arnold', 'Konaté', 'Van Dijk', 'Robert.', 'Graven.', 'Mac All.', 'Szobosz.', 'Salah', 'Díaz', 'Gakpo']],
  ['arsenal', 'Arsenal FC', 'ARS', 'Londres', 'ingles', 89, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#10B981', '#FFFFFF', ['Raya', 'White', 'Saliba', 'Gabriel', 'Timber', 'Partey', 'Rice', 'Ødegaard', 'Saka', 'Havertz', 'Martinel.']],
  ['chelsea', 'Chelsea FC', 'CHE', 'Londres', 'ingles', 85, '#1D4ED8', '#FFFFFF', 'SOLID', '#1D4ED8', '#FFFFFF', '#EAB308', '#FFFFFF', ['Sánchez', 'Gusto', 'Fofana', 'Colwill', 'Cucur.', 'Caicedo', 'Enzo', 'Palmer', 'Madueke', 'Jackson', 'Neto']],
  ['manutd', 'Manchester Utd', 'MUN', 'Manchester', 'ingles', 83, '#B91C1C', '#111827', 'SOLID', '#FFFFFF', '#111827', '#22C55E', '#FFFFFF', ['Onana', 'Mazraoui', 'De Ligt', 'L.Mart.', 'Dalot', 'Casemiro', 'Mainoo', 'Bruno F.', 'Amad', 'Højlund', 'Rashford']],
  ['tottenham', 'Tottenham', 'TOT', 'Londres', 'ingles', 83, '#F8FAFC', '#1E3A8A', 'SOLID', '#1E3A8A', '#F8FAFC', '#F59E0B', '#1E3A8A', ['Vicario', 'Porro', 'Romero', 'Van d.V', 'Udogie', 'Bissouma', 'Sarr', 'Maddison', 'Johnson', 'Solanke', 'Son']],
  ['newcastle', 'Newcastle Utd', 'NEW', 'Newcastle', 'ingles', 83, '#111827', '#FFFFFF', 'VERTICAL', '#111827', '#111827', '#22C55E', '#EF4444'],
  ['astonvilla', 'Aston Villa', 'AVL', 'Birmingham', 'ingles', 83, '#7F1D1D', '#7DD3FC', 'SOLID', '#FFFFFF', '#7DD3FC', '#10B981', '#FFFFFF'],
  ['brighton', 'Brighton', 'BHA', 'Brighton', 'ingles', 80, '#2563EB', '#FFFFFF', 'VERTICAL', '#2563EB', '#FFFFFF', '#F59E0B', '#FFFFFF'],
  ['westham', 'West Ham Utd', 'WHU', 'Londres', 'ingles', 79, '#7F1D1D', '#38BDF8', 'SOLID', '#FFFFFF', '#7F1D1D', '#22C55E', '#FFFFFF'],
  ['crystalpalace', 'Crystal Palace', 'CRY', 'Londres', 'ingles', 78, '#1D4ED8', '#DC2626', 'VERTICAL', '#1D4ED8', '#DC2626', '#FACC15', '#FFFFFF'],
  ['fulham', 'Fulham FC', 'FUL', 'Londres', 'ingles', 78, '#F8FAFC', '#111827', 'SOLID', '#111827', '#F8FAFC', '#0EA5E9', '#111827'],
  ['brentford', 'Brentford FC', 'BRE', 'Londres', 'ingles', 77, '#DC2626', '#FFFFFF', 'VERTICAL', '#111827', '#DC2626', '#22C55E', '#111827'],
  ['wolves', 'Wolverhampton', 'WOL', 'Wolverhampton', 'ingles', 77, '#F59E0B', '#111827', 'SOLID', '#111827', '#F59E0B', '#10B981', '#111827'],
  ['bournemouth', 'Bournemouth', 'BOU', 'Bournemouth', 'ingles', 77, '#DC2626', '#111827', 'VERTICAL', '#111827', '#111827', '#0EA5E9', '#FFFFFF'],
  ['everton', 'Everton FC', 'EVE', 'Liverpool', 'ingles', 76, '#1D4ED8', '#FFFFFF', 'SOLID', '#FFFFFF', '#FFFFFF', '#22C55E', '#FFFFFF'],
  ['nottingham', 'Nottingham Forest', 'NFO', 'Nottingham', 'ingles', 79, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#EAB308', '#FFFFFF'],
  ['leicester', 'Leicester City', 'LEI', 'Leicester', 'ingles', 76, '#1D4ED8', '#FACC15', 'SOLID', '#FFFFFF', '#1D4ED8', '#10B981', '#FFFFFF'],
  ['ipswich', 'Ipswich Town', 'IPS', 'Ipswich', 'ingles', 73, '#1D4ED8', '#FFFFFF', 'SOLID', '#FFFFFF', '#1D4ED8', '#F97316', '#FFFFFF'],
  ['southampton', 'Southampton', 'SOU', 'Southampton', 'ingles', 73, '#DC2626', '#FFFFFF', 'VERTICAL', '#111827', '#DC2626', '#0EA5E9', '#FFFFFF'],

  // ==================== LIGA ITALIANA — SERIE A (20 clubes) ====================
  ['inter', 'Inter Milano', 'INT', 'Milão', 'italiano', 89, '#1D4ED8', '#111827', 'VERTICAL', '#111827', '#111827', '#EAB308', '#F5C400', ['Sommer', 'Pavard', 'Acerbi', 'Bastoni', 'Dimarco', 'Barella', 'Çalhan.', 'Mkhit.', 'Dumfries', 'Lautaro', 'Thuram']],
  ['juventus', 'Juventus', 'JUV', 'Turim', 'italiano', 86, '#F8FAFC', '#111827', 'VERTICAL', '#F8FAFC', '#F8FAFC', '#10B981', '#C81E2B', ['Di Greg.', 'Savona', 'Gatti', 'Kalulu', 'Cambiaso', 'Locat.', 'Thuram', 'Koopm.', 'Conceiç.', 'Vlahović', 'Yıldız']],
  ['milan', 'AC Milan', 'ACM', 'Milão', 'italiano', 85, '#B91C1C', '#111827', 'VERTICAL', '#F8FAFC', '#111827', '#22C55E', '#FFFFFF', ['Maignan', 'Emerson', 'Tomori', 'Pavlović', 'Theo', 'Fofana', 'Reijnd.', 'Pulisic', 'Chukw.', 'Morata', 'Leão']],
  ['napoli', 'SSC Napoli', 'NAP', 'Nápoles', 'italiano', 85, '#0EA5E9', '#FFFFFF', 'SOLID', '#FFFFFF', '#0EA5E9', '#F59E0B', '#FFFFFF', ['Meret', 'Di Lor.', 'Rrahm.', 'Buong.', 'Olivera', 'Anguissa', 'Lobotka', 'McTom.', 'Politano', 'Lukaku', 'Kvara']],
  ['atalanta', 'Atalanta BC', 'ATA', 'Bérgamo', 'italiano', 85, '#1D4ED8', '#111827', 'VERTICAL', '#111827', '#111827', '#22C55E', '#FFFFFF'],
  ['roma', 'AS Roma', 'ROM', 'Roma', 'italiano', 81, '#991B1B', '#F5B700', 'SOLID', '#F8FAFC', '#991B1B', '#0EA5E9', '#F5B700', ['Svilar', 'Çelik', 'Mancini', 'Ndicka', 'Angeliño', 'Koné', 'Crist.', 'Pellegr.', 'Dybala', 'Dovbyk', 'Soulé']],
  ['lazio', 'SS Lazio', 'LAZ', 'Roma', 'italiano', 80, '#7DD3FC', '#FFFFFF', 'SOLID', '#FFFFFF', '#7DD3FC', '#22C55E', '#0F172A', ['Provedel', 'Marušić', 'Gila', 'Romagn.', 'Tavares', 'Guend.', 'Rovella', 'Dia', 'Isaksen', 'Castell.', 'Zaccagni']],
  ['fiorentina', 'Fiorentina', 'FIO', 'Florença', 'italiano', 80, '#6D28D9', '#FFFFFF', 'SOLID', '#6D28D9', '#6D28D9', '#10B981', '#FFFFFF'],
  ['bologna', 'Bologna FC', 'BOL', 'Bolonha', 'italiano', 79, '#991B1B', '#1E3A8A', 'VERTICAL', '#FFFFFF', '#1E3A8A', '#FACC15', '#FFFFFF'],
  ['torino', 'Torino FC', 'TOR', 'Turim', 'italiano', 77, '#7F1D1D', '#FFFFFF', 'SOLID', '#7F1D1D', '#111827', '#0EA5E9', '#FFFFFF'],
  ['udinese', 'Udinese', 'UDI', 'Údine', 'italiano', 76, '#F8FAFC', '#111827', 'VERTICAL', '#111827', '#F8FAFC', '#F97316', '#EF4444'],
  ['genoa', 'Genoa CFC', 'GEN', 'Gênova', 'italiano', 75, '#B91C1C', '#1E3A8A', 'VERTICAL', '#1E3A8A', '#1E3A8A', '#22C55E', '#FFFFFF'],
  ['verona', 'Hellas Verona', 'VER', 'Verona', 'italiano', 74, '#1E3A8A', '#FACC15', 'SOLID', '#1E3A8A', '#FACC15', '#10B981', '#FACC15'],
  ['lecce', 'US Lecce', 'LEC', 'Lecce', 'italiano', 73, '#FACC15', '#DC2626', 'VERTICAL', '#1E3A8A', '#DC2626', '#0EA5E9', '#FFFFFF'],
  ['cagliari', 'Cagliari', 'CAG', 'Cagliari', 'italiano', 74, '#B91C1C', '#1E3A8A', 'VERTICAL', '#1E3A8A', '#1E3A8A', '#22C55E', '#FFFFFF'],
  ['empoli', 'Empoli FC', 'EMP', 'Empoli', 'italiano', 73, '#1D4ED8', '#FFFFFF', 'SOLID', '#1D4ED8', '#1D4ED8', '#F59E0B', '#FFFFFF'],
  ['monza', 'AC Monza', 'MON', 'Monza', 'italiano', 74, '#DC2626', '#FFFFFF', 'SOLID', '#DC2626', '#DC2626', '#10B981', '#FFFFFF'],
  ['parma', 'Parma Calcio', 'PAR', 'Parma', 'italiano', 74, '#F8FAFC', '#111827', 'HORIZONTAL', '#111827', '#F8FAFC', '#FACC15', '#111827'],
  ['como', 'Como 1907', 'COM', 'Como', 'italiano', 74, '#1D4ED8', '#FFFFFF', 'SOLID', '#1D4ED8', '#1D4ED8', '#22C55E', '#FFFFFF'],
  ['venezia', 'Venezia FC', 'VEN', 'Veneza', 'italiano', 72, '#111827', '#F97316', 'HORIZONTAL', '#111827', '#111827', '#0EA5E9', '#10B981'],

  // ==================== LIGA PORTUGUESA — LIGA PORTUGAL (18 clubes) ====================
  ['sporting', 'Sporting CP', 'SCP', 'Lisboa', 'portugues', 86, '#15803D', '#FFFFFF', 'HORIZONTAL', '#111827', '#15803D', '#0EA5E9', '#FFFFFF', ['Israel', 'St.Juste', 'Diom.', 'Inácio', 'Quenda', 'Hjulm.', 'Morita', 'Pote', 'Trincão', 'Gyökeres', 'Araújo']],
  ['benfica', 'SL Benfica', 'SLB', 'Lisboa', 'portugues', 84, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#0EA5E9', '#FFFFFF', ['Trubin', 'Bah', 'A.Silva', 'Otamendi', 'Carreras', 'Florent.', 'Aursnes', 'Kökçü', 'Di María', 'Pavlidis', 'Aktür.']],
  ['porto', 'FC Porto', 'FCP', 'Porto', 'portugues', 83, '#1D4ED8', '#FFFFFF', 'VERTICAL', '#1D4ED8', '#FFFFFF', '#FACC15', '#1E3A8A', ['D.Costa', 'J.Mário', 'Djaló', 'Pérez', 'Moura', 'Varela', 'Nico', 'Fábio V.', 'Pepê', 'Samu', 'Galeno']],
  ['braga', 'SC Braga', 'SCB', 'Braga', 'portugues', 79, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#10B981', '#FFFFFF', ['Matheus', 'V.Gómez', 'Niakaté', 'Oliveira', 'Marín', 'Carvalho', 'Moutinho', 'Horta', 'Bruma', 'Ruiz', 'Fern.']],
  ['vitoria', 'Vitória SC', 'VSC', 'Guimarães', 'portugues', 77, '#F8FAFC', '#111827', 'SOLID', '#111827', '#F8FAFC', '#F97316', '#111827'],
  ['famalicao', 'FC Famalicão', 'FAM', 'Famalicão', 'portugues', 74, '#1E3A8A', '#FFFFFF', 'SOLID', '#1E3A8A', '#1E3A8A', '#22C55E', '#FFFFFF'],
  ['moreirense', 'Moreirense FC', 'MOR', 'Moreira', 'portugues', 73, '#15803D', '#FFFFFF', 'HORIZONTAL', '#FFFFFF', '#15803D', '#EAB308', '#111827'],
  ['boavista', 'Boavista FC', 'BOA', 'Porto', 'portugues', 72, '#111827', '#FFFFFF', 'HORIZONTAL', '#111827', '#FFFFFF', '#22C55E', '#F5C400'],
  ['arouca', 'FC Arouca', 'ARO', 'Arouca', 'portugues', 72, '#FACC15', '#1E3A8A', 'SOLID', '#1E3A8A', '#FACC15', '#10B981', '#1E3A8A'],
  ['gilvicente', 'Gil Vicente', 'GIL', 'Barcelos', 'portugues', 72, '#DC2626', '#1E3A8A', 'SOLID', '#1E3A8A', '#DC2626', '#0EA5E9', '#FFFFFF'],
  ['casapia', 'Casa Pia AC', 'CPA', 'Lisboa', 'portugues', 72, '#111827', '#FFFFFF', 'SOLID', '#111827', '#111827', '#F59E0B', '#FFFFFF'],
  ['estoril', 'Estoril Praia', 'EST', 'Estoril', 'portugues', 71, '#FACC15', '#1D4ED8', 'SOLID', '#1D4ED8', '#FACC15', '#22C55E', '#1D4ED8'],
  ['farense', 'SC Farense', 'FAR', 'Faro', 'portugues', 70, '#111827', '#FFFFFF', 'SOLID', '#111827', '#FFFFFF', '#0EA5E9', '#F5C400'],
  ['rioave', 'Rio Ave FC', 'RIO', 'Vila do Conde', 'portugues', 73, '#15803D', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#15803D', '#F97316', '#FFFFFF'],
  ['estrela', 'Estrela Amadora', 'CFA', 'Amadora', 'portugues', 70, '#DC2626', '#15803D', 'HORIZONTAL', '#111827', '#DC2626', '#EAB308', '#FFFFFF'],
  ['santaclara', 'CD Santa Clara', 'SCL', 'Ponta Delgada', 'portugues', 73, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#10B981', '#FFFFFF'],
  ['nacional', 'CD Nacional', 'NAC', 'Funchal', 'portugues', 70, '#111827', '#FFFFFF', 'VERTICAL', '#111827', '#111827', '#0EA5E9', '#FFFFFF'],
  ['avs', 'AVS Futebol SAD', 'AVS', 'Vila das Aves', 'portugues', 69, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#22C55E', '#FFFFFF'],

  // ==================== LIGA HOLANDESA — EREDIVISIE (18 clubes) ====================
  ['psv', 'PSV Eindhoven', 'PSV', 'Eindhoven', 'holandes', 84, '#DC2626', '#FFFFFF', 'VERTICAL', '#111827', '#FFFFFF', '#0EA5E9', '#111827', ['Benítez', 'Karsdorp', 'Flamingo', 'Boscagli', 'Dams', 'Schouten', 'Veerman', 'Saibari', 'Bakayoko', 'De Jong', 'Lang']],
  ['feyenoord', 'Feyenoord', 'FEY', 'Roterdã', 'holandes', 82, '#DC2626', '#FFFFFF', 'VERTICAL', '#111827', '#111827', '#10B981', '#F5C400', ['Wellen.', 'Lotomba', 'Beelen', 'Hancko', 'Bueno', 'Hwang', 'Timber', 'Milambo', 'Paixão', 'Giménez', 'Osman']],
  ['ajax', 'AFC Ajax', 'AJA', 'Amsterdã', 'holandes', 82, '#F8FAFC', '#DC2626', 'VERTICAL', '#F8FAFC', '#F8FAFC', '#22C55E', '#111827', ['Pasveer', 'Rensch', 'Šutalo', 'Baas', 'Hato', 'Hender.', 'Taylor', 'Klaassen', 'Berghuis', 'Brobbey', 'Godts']],
  ['az', 'AZ Alkmaar', 'AZ', 'Alkmaar', 'holandes', 78, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#FFFFFF', '#EAB308', '#FFFFFF'],
  ['twente', 'FC Twente', 'TWE', 'Enschede', 'holandes', 77, '#B91C1C', '#FFFFFF', 'SOLID', '#B91C1C', '#B91C1C', '#0EA5E9', '#FFFFFF'],
  ['utrecht', 'FC Utrecht', 'UTR', 'Utreque', 'holandes', 76, '#DC2626', '#FFFFFF', 'HORIZONTAL', '#FFFFFF', '#DC2626', '#22C55E', '#FFFFFF'],
  ['heerenveen', 'SC Heerenveen', 'HEE', 'Heerenveen', 'holandes', 73, '#1D4ED8', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#1D4ED8', '#F97316', '#EF4444'],
  ['gaeagles', 'Go Ahead Eagles', 'GAE', 'Deventer', 'holandes', 73, '#DC2626', '#FACC15', 'VERTICAL', '#DC2626', '#FACC15', '#10B981', '#FFFFFF'],
  ['nec', 'NEC Nijmegen', 'NEC', 'Nimegue', 'holandes', 73, '#DC2626', '#15803D', 'HORIZONTAL', '#111827', '#111827', '#0EA5E9', '#FFFFFF'],
  ['sparta', 'Sparta Rotterdam', 'SPA', 'Roterdã', 'holandes', 72, '#DC2626', '#FFFFFF', 'VERTICAL', '#111827', '#111827', '#22C55E', '#FFFFFF'],
  ['fortuna', 'Fortuna Sittard', 'FOR', 'Sittard', 'holandes', 71, '#FACC15', '#15803D', 'SOLID', '#15803D', '#FACC15', '#0EA5E9', '#15803D'],
  ['heracles', 'Heracles Almelo', 'HER', 'Almelo', 'holandes', 71, '#111827', '#FFFFFF', 'VERTICAL', '#111827', '#111827', '#F59E0B', '#FFFFFF'],
  ['zwolle', 'PEC Zwolle', 'PEC', 'Zwolle', 'holandes', 71, '#1D4ED8', '#FFFFFF', 'HORIZONTAL', '#FFFFFF', '#1D4ED8', '#22C55E', '#FFFFFF'],
  ['rkc', 'RKC Waalwijk', 'RKC', 'Waalwijk', 'holandes', 69, '#FACC15', '#1D4ED8', 'SOLID', '#1D4ED8', '#FACC15', '#10B981', '#1D4ED8'],
  ['almere', 'Almere City FC', 'ALM', 'Almere', 'holandes', 69, '#DC2626', '#111827', 'SOLID', '#111827', '#DC2626', '#0EA5E9', '#FFFFFF'],
  ['willemii', 'Willem II', 'WIL', 'Tilburgo', 'holandes', 71, '#DC2626', '#1D4ED8', 'VERTICAL', '#FFFFFF', '#FFFFFF', '#EAB308', '#FFFFFF'],
  ['nac', 'NAC Breda', 'NAC', 'Breda', 'holandes', 70, '#FACC15', '#111827', 'SASH', '#111827', '#FACC15', '#22C55E', '#111827'],
  ['groningen', 'FC Groningen', 'GRO', 'Groninga', 'holandes', 71, '#15803D', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#15803D', '#F97316', '#FFFFFF'],

  // ==================== LIGA BRASILEIRA — SÉRIE A (20 clubes) ====================
  ['flamengo', 'Flamengo', 'FLA', 'Rio de Janeiro', 'brasileiro', 84, '#C81E2B', '#111827', 'HORIZONTAL', '#F8FAFC', '#C81E2B', '#EAB308', '#FFFFFF', ['Rossi', 'Wesley', 'Léo Ort.', 'Léo Per.', 'Ayrton', 'Pulgar', 'Gerson', 'Arrasc.', 'L.Araújo', 'Pedro', 'B.Henr.']],
  ['palmeiras', 'Palmeiras', 'PAL', 'São Paulo', 'brasileiro', 84, '#15803D', '#FFFFFF', 'SOLID', '#FFFFFF', '#15803D', '#0EA5E9', '#FFFFFF', ['Weverton', 'M.Rocha', 'Gómez', 'Murilo', 'Piquerez', 'Aníbal', 'R.Ríos', 'Veiga', 'Estêvão', 'Flaco', 'Felipe A.']],
  ['botafogo', 'Botafogo', 'BOT', 'Rio de Janeiro', 'brasileiro', 83, '#111827', '#F8FAFC', 'VERTICAL', '#111827', '#FFFFFF', '#F59E0B', '#F5C400', ['John', 'Vitinho', 'Bastos', 'Barboza', 'Telles', 'Gregore', 'Marlon F.', 'Almada', 'Luiz H.', 'I.Jesus', 'Savarino']],
  ['atleticomg', 'Atlético-MG', 'CAM', 'Belo Horizonte', 'brasileiro', 81, '#111827', '#F8FAFC', 'VERTICAL', '#111827', '#FFFFFF', '#FACC15', '#EF4444', ['Everson', 'Saravia', 'Lyanco', 'Alonso', 'Arana', 'Battaglia', 'Fausto', 'Scarpa', 'Paulinho', 'Hulk', 'Bernard']],
  ['corinthians', 'Corinthians', 'COR', 'São Paulo', 'brasileiro', 80, '#F8FAFC', '#111827', 'SOLID', '#111827', '#F8FAFC', '#F97316', '#111827', ['Hugo S.', 'Matheus.', 'A.Ramal.', 'Cacá', 'Matheus B', 'Raniele', 'Carrillo', 'Garro', 'Talles', 'Yuri A.', 'Memphis']],
  ['saopaulo', 'São Paulo', 'SAO', 'São Paulo', 'brasileiro', 80, '#F8FAFC', '#C81E2B', 'HORIZONTAL', '#F8FAFC', '#F8FAFC', '#10B981', '#111827', ['Rafael', 'Rafinha', 'Arboleda', 'Alan Fr.', 'Weling.', 'Luiz G.', 'Alisson', 'Luciano', 'Lucas', 'Calleri', 'Ferreira']],
  ['inter_br', 'Internacional', 'SCI', 'Porto Alegre', 'brasileiro', 80, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#111827', '#FFFFFF', ['Rochet', 'Bustos', 'Vitão', 'Mercado', 'Bernabei', 'Fernando', 'Thiago M', 'Alan Pat.', 'Gabriel', 'Borré', 'Wesley']],
  ['cruzeiro', 'Cruzeiro', 'CRU', 'Belo Horizonte', 'brasileiro', 80, '#1E40AF', '#FFFFFF', 'SOLID', '#FFFFFF', '#1E40AF', '#F59E0B', '#FFFFFF', ['Cássio', 'William', 'Zé Ival.', 'Villalba', 'Marlon', 'Walace', 'Matheus.', 'Pereira', 'Veron', 'Kaio J.', 'Barreal']],
  ['gremio', 'Grêmio', 'GRE', 'Porto Alegre', 'brasileiro', 79, '#0284C7', '#111827', 'VERTICAL', '#111827', '#FFFFFF', '#22C55E', '#FFFFFF', ['Marches.', 'João P.', 'Jemerson', 'Kannem.', 'Reinaldo', 'Villas.', 'Pepê', 'Cristaldo', 'Soteldo', 'Braith.', 'Aravena']],
  ['fluminense', 'Fluminense', 'FLU', 'Rio de Janeiro', 'brasileiro', 79, '#7F1D1D', '#15803D', 'VERTICAL', '#FFFFFF', '#FFFFFF', '#0EA5E9', '#FFFFFF', ['Fábio', 'S.Xavier', 'T.Silva', 'T.Santos', 'Marcelo', 'Martinelli', 'Ganso', 'Arias', 'Keno', 'Cano', 'Kauã E.']],
  ['bahia', 'EC Bahia', 'BAH', 'Salvador', 'brasileiro', 78, '#1D4ED8', '#DC2626', 'VERTICAL', '#FFFFFF', '#DC2626', '#EAB308', '#FFFFFF'],
  ['fortaleza', 'Fortaleza EC', 'FOR', 'Fortaleza', 'brasileiro', 79, '#1D4ED8', '#DC2626', 'HORIZONTAL', '#1D4ED8', '#DC2626', '#22C55E', '#FFFFFF'],
  ['vasco', 'Vasco da Gama', 'VAS', 'Rio de Janeiro', 'brasileiro', 77, '#111827', '#FFFFFF', 'SASH', '#111827', '#111827', '#10B981', '#EF4444'],
  ['santos', 'Santos FC', 'SAN', 'Santos', 'brasileiro', 78, '#F8FAFC', '#111827', 'SOLID', '#F8FAFC', '#F8FAFC', '#0EA5E9', '#111827', ['G.Brazão', 'JP Cherm.', 'Gil', 'L.Peres', 'Escobar', 'J.Schmidt', 'Pituca', 'Neymar Jr', 'Soteldo', 'Tiquinho', 'Guilherme']],
  ['athleticopr', 'Athletico-PR', 'CAP', 'Curitiba', 'brasileiro', 77, '#DC2626', '#111827', 'VERTICAL', '#111827', '#111827', '#FACC15', '#FFFFFF'],
  ['bragantino', 'RB Bragantino', 'RBB', 'Bragança', 'brasileiro', 76, '#F8FAFC', '#DC2626', 'SOLID', '#F8FAFC', '#DC2626', '#22C55E', '#111827'],
  ['vitoria_ba', 'EC Vitória', 'VIT', 'Salvador', 'brasileiro', 74, '#DC2626', '#111827', 'HORIZONTAL', '#111827', '#DC2626', '#0EA5E9', '#FFFFFF'],
  ['juventude', 'EC Juventude', 'JUV', 'Caxias do Sul', 'brasileiro', 73, '#15803D', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#15803D', '#F59E0B', '#FFFFFF'],
  ['cuiaba', 'Cuiabá EC', 'CUI', 'Cuiabá', 'brasileiro', 73, '#15803D', '#FACC15', 'SOLID', '#15803D', '#FACC15', '#0EA5E9', '#FACC15'],
  ['atleticogo', 'Atlético-GO', 'ACG', 'Goiânia', 'brasileiro', 72, '#DC2626', '#111827', 'HORIZONTAL', '#111827', '#111827', '#22C55E', '#FFFFFF'],

  // ==================== LIGA ARGENTINA — LIGA PROFESIONAL (28 clubes) ====================
  ['river', 'River Plate', 'RIV', 'Buenos Aires', 'argentino', 83, '#F8FAFC', '#DC2626', 'SASH', '#111827', '#F8FAFC', '#10B981', '#111827', ['Armani', 'Bustos', 'Pezzella', 'P.Díaz', 'Acuña', 'Kranev.', 'Simón', 'Meza', 'Mastant.', 'Borja', 'Colidio']],
  ['boca', 'Boca Juniors', 'BOC', 'Buenos Aires', 'argentino', 82, '#1E3A8A', '#FACC15', 'HORIZONTAL', '#1E3A8A', '#1E3A8A', '#22C55E', '#FACC15', ['Romero', 'Advínc.', 'Lema', 'Rojo', 'Blanco', 'Miramón', 'Belmonte', 'Zenón', 'Zeballos', 'Cavani', 'Merentiel']],
  ['racing', 'Racing Club', 'RAC', 'Avellaneda', 'argentino', 81, '#38BDF8', '#FFFFFF', 'VERTICAL', '#111827', '#38BDF8', '#F97316', '#0F172A', ['Arias', 'Martir.', 'Di Cés.', 'Sosa', 'Rojas', 'Nardoni', 'Almendra', 'Quintero', 'Salas', 'Maravilla', 'Carbon.']],
  ['velez', 'Vélez Sarsfield', 'VEL', 'Buenos Aires', 'argentino', 79, '#F8FAFC', '#1D4ED8', 'HORIZONTAL', '#F8FAFC', '#F8FAFC', '#22C55E', '#1D4ED8'],
  ['talleres', 'Talleres', 'TAL', 'Córdoba', 'argentino', 78, '#1E3A8A', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#1E3A8A', '#FACC15', '#FFFFFF'],
  ['independiente', 'Independiente', 'IND', 'Avellaneda', 'argentino', 77, '#DC2626', '#FFFFFF', 'SOLID', '#1E3A8A', '#DC2626', '#EAB308', '#FFFFFF'],
  ['estudiantes', 'Estudiantes LP', 'EST', 'La Plata', 'argentino', 77, '#DC2626', '#FFFFFF', 'VERTICAL', '#111827', '#111827', '#0EA5E9', '#111827'],
  ['huracan', 'CA Huracán', 'HUR', 'Buenos Aires', 'argentino', 77, '#F8FAFC', '#DC2626', 'SOLID', '#F8FAFC', '#DC2626', '#10B981', '#DC2626'],
  ['sanlorenzo', 'San Lorenzo', 'SLO', 'Buenos Aires', 'argentino', 76, '#1E3A8A', '#DC2626', 'VERTICAL', '#1E3A8A', '#1E3A8A', '#22C55E', '#FFFFFF'],
  ['lanus', 'CA Lanús', 'LAN', 'Lanús', 'argentino', 76, '#7F1D1D', '#FFFFFF', 'SOLID', '#7F1D1D', '#7F1D1D', '#0EA5E9', '#FFFFFF'],
  ['argentinos', 'Argentinos Jrs', 'AAA', 'Buenos Aires', 'argentino', 76, '#DC2626', '#FFFFFF', 'SASH', '#DC2626', '#DC2626', '#22C55E', '#FFFFFF'],
  ['newells', 'Newells Old Boys', 'NOB', 'Rosário', 'argentino', 75, '#DC2626', '#111827', 'VERTICAL', '#111827', '#111827', '#EAB308', '#FFFFFF'],
  ['rosario', 'Rosario Central', 'CAR', 'Rosário', 'argentino', 76, '#1E3A8A', '#FACC15', 'VERTICAL', '#1E3A8A', '#FACC15', '#10B981', '#FFFFFF'],
  ['defensa', 'Defensa y Justicia', 'DYJ', 'Varela', 'argentino', 75, '#15803D', '#FACC15', 'HORIZONTAL', '#15803D', '#FACC15', '#0EA5E9', '#111827'],
  ['godoycruz', 'Godoy Cruz', 'GOD', 'Mendoza', 'argentino', 75, '#1D4ED8', '#FFFFFF', 'VERTICAL', '#1D4ED8', '#1D4ED8', '#F97316', '#FFFFFF'],
  ['belgrano', 'CA Belgrano', 'BEL', 'Córdoba', 'argentino', 74, '#38BDF8', '#111827', 'SOLID', '#111827', '#38BDF8', '#22C55E', '#111827'],
  ['instituto', 'Instituto ACC', 'INS', 'Córdoba', 'argentino', 74, '#DC2626', '#FFFFFF', 'VERTICAL', '#111827', '#111827', '#0EA5E9', '#FFFFFF'],
  ['gimnasia', 'Gimnasia LP', 'GLP', 'La Plata', 'argentino', 74, '#F8FAFC', '#1E3A8A', 'HORIZONTAL', '#F8FAFC', '#1E3A8A', '#10B981', '#1E3A8A'],
  ['banfield', 'CA Banfield', 'BAN', 'Banfield', 'argentino', 73, '#15803D', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#15803D', '#FACC15', '#111827'],
  ['platense', 'CA Platense', 'PLA', 'Vicente López', 'argentino', 74, '#5C3A21', '#FFFFFF', 'HORIZONTAL', '#5C3A21', '#5C3A21', '#22C55E', '#FFFFFF'],
  ['union_arg', 'Unión Santa Fe', 'UNI', 'Santa Fe', 'argentino', 74, '#DC2626', '#FFFFFF', 'VERTICAL', '#111827', '#111827', '#0EA5E9', '#FFFFFF'],
  ['tucuman', 'Atlético Tucumán', 'ATU', 'Tucumán', 'argentino', 74, '#38BDF8', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#38BDF8', '#EAB308', '#111827'],
  ['barracas', 'Barracas Central', 'BAR', 'Buenos Aires', 'argentino', 71, '#DC2626', '#FFFFFF', 'HORIZONTAL', '#DC2626', '#DC2626', '#10B981', '#FFFFFF'],
  ['centralcordoba', 'Central Córdoba', 'CCO', 'Santiago', 'argentino', 72, '#111827', '#FFFFFF', 'VERTICAL', '#111827', '#111827', '#F97316', '#FFFFFF'],
  ['sarmiento', 'CA Sarmiento', 'SAR', 'Junín', 'argentino', 71, '#15803D', '#FFFFFF', 'SOLID', '#15803D', '#15803D', '#0EA5E9', '#FFFFFF'],
  ['tigre', 'CA Tigre', 'TIG', 'Victoria', 'argentino', 72, '#1D4ED8', '#DC2626', 'HORIZONTAL', '#1D4ED8', '#1D4ED8', '#22C55E', '#FFFFFF'],
  ['indrivadavia', 'Ind. Rivadavia', 'CSIR', 'Mendoza', 'argentino', 71, '#1E3A8A', '#FFFFFF', 'SOLID', '#1E3A8A', '#1E3A8A', '#FACC15', '#FFFFFF'],
  ['riestra', 'Deportivo Riestra', 'RIE', 'Buenos Aires', 'argentino', 70, '#111827', '#FFFFFF', 'SOLID', '#111827', '#111827', '#10B981', '#FFFFFF'],

  // ==================== LIGA CHILENA — PRIMERA DIVISIÓN (16 clubes) ====================
  ['colocolo', 'Colo-Colo', 'COL', 'Santiago', 'chileno', 77, '#F8FAFC', '#111827', 'SOLID', '#111827', '#F8FAFC', '#22C55E', '#111827', ['Cortés', 'Isla', 'Falcón', 'Saldivia', 'Wiemb.', 'Pavez', 'Vidal', 'Gil', 'Palacios', 'Correa', 'Cepeda']],
  ['uchile', 'U. de Chile', 'UCH', 'Santiago', 'chileno', 76, '#1D4ED8', '#DC2626', 'SOLID', '#1D4ED8', '#1D4ED8', '#FACC15', '#FFFFFF', ['Castell.', 'Hormaz.', 'Calderón', 'Zald.', 'Morales', 'Díaz', 'Aránguiz', 'Assadi', 'Guerrero', 'Palacios', 'Fernán.']],
  ['ucatolica', 'U. Católica', 'UCA', 'Santiago', 'chileno', 75, '#F8FAFC', '#2563EB', 'HORIZONTAL', '#2563EB', '#F8FAFC', '#F97316', '#111827'],
  ['uespanola', 'Unión Española', 'UE', 'Santiago', 'chileno', 73, '#B91C1C', '#FACC15', 'SOLID', '#1E3A8A', '#111827', '#0EA5E9', '#FACC15'],
  ['palestino', 'CD Palestino', 'PAL', 'Santiago', 'chileno', 74, '#15803D', '#DC2626', 'VERTICAL', '#111827', '#DC2626', '#EAB308', '#FFFFFF'],
  ['everton_chi', 'Everton Viña', 'EVE', 'Viña del Mar', 'chileno', 73, '#1E3A8A', '#FACC15', 'HORIZONTAL', '#1E3A8A', '#1E3A8A', '#22C55E', '#FACC15'],
  ['coquimbo', 'Coquimbo Unido', 'COQ', 'Coquimbo', 'chileno', 73, '#FACC15', '#111827', 'SOLID', '#111827', '#FACC15', '#0EA5E9', '#111827'],
  ['huachipato', 'Huachipato', 'HUA', 'Talcahuano', 'chileno', 73, '#111827', '#1D4ED8', 'VERTICAL', '#111827', '#111827', '#10B981', '#FFFFFF'],
  ['audax', 'Audax Italiano', 'AUD', 'Santiago', 'chileno', 71, '#15803D', '#FFFFFF', 'SOLID', '#FFFFFF', '#15803D', '#F59E0B', '#FFFFFF'],
  ['ohiggins', 'OHiggins FC', 'OHI', 'Rancagua', 'chileno', 71, '#38BDF8', '#111827', 'SOLID', '#111827', '#38BDF8', '#22C55E', '#111827'],
  ['cobresal', 'CD Cobresal', 'CSL', 'El Salvador', 'chileno', 71, '#F97316', '#FFFFFF', 'SOLID', '#FFFFFF', '#F97316', '#0EA5E9', '#FFFFFF'],
  ['nublense', 'Ñublense', 'NUB', 'Chillán', 'chileno', 72, '#DC2626', '#111827', 'SOLID', '#111827', '#DC2626', '#EAB308', '#FFFFFF'],
  ['lacalera', 'Unión La Calera', 'ULC', 'La Calera', 'chileno', 70, '#DC2626', '#FFFFFF', 'SOLID', '#DC2626', '#DC2626', '#10B981', '#FFFFFF'],
  ['iquique', 'Deportes Iquique', 'IQU', 'Iquique', 'chileno', 72, '#38BDF8', '#FFFFFF', 'SOLID', '#FFFFFF', '#38BDF8', '#F97316', '#111827'],
  ['cobreloa', 'CD Cobreloa', 'COB', 'Calama', 'chileno', 70, '#F97316', '#FFFFFF', 'SOLID', '#F97316', '#F97316', '#22C55E', '#FFFFFF'],
  ['copiapo', 'Deportes Copiapó', 'COP', 'Copiapó', 'chileno', 69, '#DC2626', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#DC2626', '#0EA5E9', '#FFFFFF'],

  // ==================== LIGA COLOMBIANA — LIGA BETPLAY (20 clubes) ====================
  ['atlnacional', 'Atlético Nacional', 'NAL', 'Medellín', 'colombiano', 78, '#15803D', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#15803D', '#0EA5E9', '#FFFFFF', ['Ospina', 'Román', 'Tesillo', 'Arias', 'Angulo', 'Campuz.', 'Cardona', 'Ceppel.', 'Hinestr.', 'Morelos', 'Sarm.']],
  ['millonarios', 'Millonarios FC', 'MIL', 'Bogotá', 'colombiano', 77, '#1D4ED8', '#FFFFFF', 'SOLID', '#FFFFFF', '#1D4ED8', '#22C55E', '#FFFFFF'],
  ['americacali', 'América de Cali', 'AME', 'Cali', 'colombiano', 76, '#DC2626', '#FFFFFF', 'SOLID', '#DC2626', '#DC2626', '#10B981', '#FFFFFF'],
  ['junior', 'Junior FC', 'JUN', 'Barranquilla', 'colombiano', 76, '#DC2626', '#FFFFFF', 'VERTICAL', '#1D4ED8', '#FFFFFF', '#EAB308', '#1D4ED8'],
  ['santafe', 'Ind. Santa Fe', 'SFE', 'Bogotá', 'colombiano', 76, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#0EA5E9', '#FFFFFF'],
  ['medellin', 'Ind. Medellín', 'DIM', 'Medellín', 'colombiano', 75, '#B91C1C', '#1D4ED8', 'SOLID', '#1D4ED8', '#B91C1C', '#22C55E', '#FFFFFF'],
  ['tolima', 'Deportes Tolima', 'TOL', 'Ibagué', 'colombiano', 75, '#7F1D1D', '#FACC15', 'SOLID', '#7F1D1D', '#7F1D1D', '#10B981', '#FACC15'],
  ['oncecaldas', 'Once Caldas', 'ONC', 'Manizales', 'colombiano', 74, '#F8FAFC', '#15803D', 'SOLID', '#F8FAFC', '#F8FAFC', '#F97316', '#111827'],
  ['depcali', 'Deportivo Cali', 'CAL', 'Cali', 'colombiano', 73, '#15803D', '#FFFFFF', 'SOLID', '#FFFFFF', '#15803D', '#0EA5E9', '#FFFFFF'],
  ['pereira', 'Dep. Pereira', 'PER', 'Pereira', 'colombiano', 73, '#DC2626', '#FACC15', 'HORIZONTAL', '#111827', '#DC2626', '#22C55E', '#FFFFFF'],
  ['laequidad', 'La Equidad', 'EQU', 'Bogotá', 'colombiano', 71, '#15803D', '#FFFFFF', 'HORIZONTAL', '#FFFFFF', '#15803D', '#EAB308', '#FFFFFF'],
  ['aguilas', 'Águilas Doradas', 'AGU', 'Rionegro', 'colombiano', 72, '#FACC15', '#111827', 'SOLID', '#111827', '#FACC15', '#10B981', '#111827'],
  ['bucaramanga', 'Atl. Bucaramanga', 'BUC', 'Bucaramanga', 'colombiano', 74, '#FACC15', '#15803D', 'SOLID', '#15803D', '#FACC15', '#0EA5E9', '#111827'],
  ['alianzafc', 'Alianza FC', 'ALI', 'Valledupar', 'colombiano', 70, '#1D4ED8', '#111827', 'HORIZONTAL', '#111827', '#1D4ED8', '#F97316', '#FFFFFF'],
  ['pasto', 'Deportivo Pasto', 'PAS', 'Pasto', 'colombiano', 71, '#DC2626', '#1D4ED8', 'SOLID', '#1D4ED8', '#DC2626', '#22C55E', '#FFFFFF'],
  ['jaguares', 'Jaguares Córdoba', 'JAG', 'Montería', 'colombiano', 69, '#38BDF8', '#FFFFFF', 'SOLID', '#FFFFFF', '#38BDF8', '#10B981', '#111827'],
  ['envigado', 'Envigado FC', 'ENV', 'Envigado', 'colombiano', 69, '#F97316', '#15803D', 'SOLID', '#15803D', '#F97316', '#0EA5E9', '#FFFFFF'],
  ['fortalezaceif', 'Fortaleza CEIF', 'FCE', 'Bogotá', 'colombiano', 70, '#1D4ED8', '#DC2626', 'HORIZONTAL', '#1D4ED8', '#DC2626', '#EAB308', '#FFFFFF'],
  ['chico', 'Boyacá Chicó', 'CHI', 'Tunja', 'colombiano', 68, '#1D4ED8', '#FFFFFF', 'HORIZONTAL', '#1D4ED8', '#1D4ED8', '#22C55E', '#FFFFFF'],
  ['patriotas', 'Patriotas Boyacá', 'PAT', 'Tunja', 'colombiano', 68, '#DC2626', '#1D4ED8', 'VERTICAL', '#1D4ED8', '#DC2626', '#F59E0B', '#FFFFFF'],

  // ==================== LIGA EQUATORIANA — LIGAPRO (16 clubes) ====================
  ['ldu', 'LDU Quito', 'LDU', 'Quito', 'equatoriano', 77, '#F8FAFC', '#1E3A8A', 'SOLID', '#F8FAFC', '#F8FAFC', '#10B981', '#1E3A8A', ['Domínguez', 'Quintero', 'Adé', 'Rodríg.', 'Quiñónez', 'Piovi', 'Alzug.', 'Cornejo', 'Estupiñ.', 'Arce', 'J.Julio']],
  ['idv', 'Ind. del Valle', 'IDV', 'Sangolquí', 'equatoriano', 78, '#111827', '#1D4ED8', 'VERTICAL', '#111827', '#111827', '#FACC15', '#FFFFFF'],
  ['barcelonasc', 'Barcelona SC', 'BSC', 'Guayaquil', 'equatoriano', 76, '#FACC15', '#111827', 'SOLID', '#111827', '#FACC15', '#22C55E', '#111827'],
  ['emelec', 'CS Emelec', 'EME', 'Guayaquil', 'equatoriano', 73, '#1D4ED8', '#FFFFFF', 'SASH', '#1D4ED8', '#1D4ED8', '#0EA5E9', '#FFFFFF'],
  ['elnacional', 'El Nacional', 'NAC', 'Quito', 'equatoriano', 72, '#DC2626', '#1D4ED8', 'SOLID', '#1D4ED8', '#DC2626', '#F97316', '#FFFFFF'],
  ['aucas', 'SD Aucas', 'AUC', 'Quito', 'equatoriano', 73, '#FACC15', '#DC2626', 'SOLID', '#DC2626', '#FACC15', '#10B981', '#DC2626'],
  ['ucatoecu', 'U. Católica (ECU)', 'UCE', 'Quito', 'equatoriano', 73, '#38BDF8', '#1E3A8A', 'SOLID', '#1E3A8A', '#38BDF8', '#EAB308', '#FFFFFF'],
  ['delfin', 'Delfín SC', 'DEL', 'Manta', 'equatoriano', 70, '#FACC15', '#1D4ED8', 'VERTICAL', '#1D4ED8', '#FACC15', '#22C55E', '#111827'],
  ['orense', 'Orense SC', 'ORE', 'Machala', 'equatoriano', 71, '#15803D', '#FACC15', 'SOLID', '#15803D', '#FACC15', '#0EA5E9', '#FACC15'],
  ['mushuc', 'Mushuc Runa', 'MUS', 'Ambato', 'equatoriano', 70, '#DC2626', '#15803D', 'HORIZONTAL', '#FFFFFF', '#DC2626', '#EAB308', '#FFFFFF'],
  ['tecnico', 'Técnico Univ.', 'TEC', 'Ambato', 'equatoriano', 70, '#DC2626', '#FFFFFF', 'HORIZONTAL', '#FFFFFF', '#DC2626', '#10B981', '#FFFFFF'],
  ['macara', 'CSD Macará', 'MAC', 'Ambato', 'equatoriano', 69, '#38BDF8', '#FFFFFF', 'SOLID', '#1E3A8A', '#38BDF8', '#F97316', '#1E3A8A'],
  ['cuenca', 'Deportivo Cuenca', 'CUE', 'Cuenca', 'equatoriano', 70, '#DC2626', '#111827', 'SOLID', '#111827', '#DC2626', '#22C55E', '#FFFFFF'],
  ['libertad_ecu', 'Libertad FC', 'LIB', 'Loja', 'equatoriano', 68, '#F97316', '#111827', 'SOLID', '#111827', '#F97316', '#0EA5E9', '#111827'],
  ['cumbaya', 'Cumbayá FC', 'CUM', 'Quito', 'equatoriano', 67, '#1D4ED8', '#FFFFFF', 'HORIZONTAL', '#1D4ED8', '#1D4ED8', '#EAB308', '#FFFFFF'],
  ['imbabura', 'Imbabura SC', 'IMB', 'Ibarra', 'equatoriano', 67, '#1D4ED8', '#DC2626', 'VERTICAL', '#FFFFFF', '#1D4ED8', '#10B981', '#FFFFFF'],

  // ==================== LIGA BOLIVIANA — DIVISIÓN PROFESIONAL (16 clubes) ====================
  ['bolivar', 'Club Bolívar', 'BOL', 'La Paz', 'boliviano', 76, '#38BDF8', '#1E3A8A', 'SOLID', '#38BDF8', '#38BDF8', '#F97316', '#0F172A', ['Lampe', 'Rocha', 'Orihuela', 'Sagredo', 'J.Sagr.', 'Justini.', 'Saucedo', 'Vaca', 'Bruno S.', 'Oviedo', 'C.Melgar']],
  ['strongest', 'The Strongest', 'STR', 'La Paz', 'boliviano', 75, '#FACC15', '#111827', 'VERTICAL', '#111827', '#111827', '#22C55E', '#FFFFFF'],
  ['alwaysready', 'Always Ready', 'CAR', 'El Alto', 'boliviano', 73, '#F8FAFC', '#DC2626', 'SASH', '#DC2626', '#F8FAFC', '#0EA5E9', '#DC2626'],
  ['wilstermann', 'J. Wilstermann', 'WIL', 'Cochabamba', 'boliviano', 72, '#DC2626', '#1E3A8A', 'SOLID', '#1E3A8A', '#DC2626', '#10B981', '#FFFFFF'],
  ['blooming', 'Club Blooming', 'BLO', 'Santa Cruz', 'boliviano', 71, '#38BDF8', '#FFFFFF', 'SOLID', '#FFFFFF', '#38BDF8', '#EAB308', '#1E3A8A'],
  ['oriente', 'Oriente Petrolero', 'OPE', 'Santa Cruz', 'boliviano', 71, '#15803D', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#15803D', '#F97316', '#FFFFFF'],
  ['aurora', 'Club Aurora', 'AUR', 'Cochabamba', 'boliviano', 71, '#38BDF8', '#1E3A8A', 'SOLID', '#1E3A8A', '#38BDF8', '#22C55E', '#FFFFFF'],
  ['nacpotosi', 'Nacional Potosí', 'NPO', 'Potosí', 'boliviano', 71, '#F8FAFC', '#DC2626', 'SASH', '#F8FAFC', '#DC2626', '#0EA5E9', '#DC2626'],
  ['guabira', 'CD Guabirá', 'GUA', 'Montero', 'boliviano', 69, '#DC2626', '#FFFFFF', 'SOLID', '#DC2626', '#DC2626', '#EAB308', '#FFFFFF'],
  ['royalpari', 'Royal Pari', 'RPA', 'Santa Cruz', 'boliviano', 69, '#DC2626', '#111827', 'SOLID', '#111827', '#DC2626', '#10B981', '#FFFFFF'],
  ['uvinto', 'Univ. de Vinto', 'UVI', 'Vinto', 'boliviano', 69, '#15803D', '#FFFFFF', 'SOLID', '#15803D', '#15803D', '#F59E0B', '#FFFFFF'],
  ['tomayapo', 'Real Tomayapo', 'RTO', 'Tarija', 'boliviano', 69, '#15803D', '#FFFFFF', 'HORIZONTAL', '#FFFFFF', '#15803D', '#0EA5E9', '#FFFFFF'],
  ['indpetrolero', 'Ind. Petrolero', 'IPE', 'Sucre', 'boliviano', 70, '#DC2626', '#FFFFFF', 'SOLID', '#1E3A8A', '#DC2626', '#22C55E', '#FFFFFF'],
  ['realsantacruz', 'Real Santa Cruz', 'RSC', 'Santa Cruz', 'boliviano', 68, '#F8FAFC', '#DC2626', 'SOLID', '#F8FAFC', '#F8FAFC', '#10B981', '#111827'],
  ['gvsanjose', 'GV San José', 'GVS', 'Oruro', 'boliviano', 70, '#1D4ED8', '#FFFFFF', 'HORIZONTAL', '#1D4ED8', '#FFFFFF', '#EAB308', '#FFFFFF'],
  ['sanantonio', 'San Antonio Bulo', 'SAB', 'Entre Ríos', 'boliviano', 71, '#38BDF8', '#15803D', 'VERTICAL', '#15803D', '#38BDF8', '#F97316', '#FFFFFF'],
];

// ==================== SELEÇÕES NACIONAIS (50 seleções) ====================
const RAW_NATIONAL_TEAMS: RawClub[] = [
  // 1..3 — Brasil, Argentina, Portugal (elencos com estrelas e fisionomias dedicadas)
  ['sel_brasil', 'Brasil', 'BRA', 'América do Sul', 'selecoes', 92, '#FACC15', '#15803D', 'SOLID', '#1D4ED8', '#F8FAFC', '#10B981', '#15803D', ['Alisson', 'Danilo', 'Militão', 'Marquinhos', 'Arana', 'Bruno G.', 'Paquetá', 'Neymar', 'Vini Jr', 'Rodrygo', 'Raphinha']],
  ['sel_argentina', 'Argentina', 'ARG', 'América do Sul', 'selecoes', 93, '#7DD3FC', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#FFFFFF', '#10B981', '#1E3A8A', ['E. Martínez', 'Molina', 'Romero', 'Otamendi', 'Tagliafico', 'De Paul', 'Mac Allister', 'Messi', 'J. Álvarez', 'Lautaro', 'Di María']],
  ['sel_portugal', 'Portugal', 'POR', 'Europa', 'selecoes', 90, '#DC2626', '#15803D', 'SOLID', '#15803D', '#DC2626', '#0EA5E9', '#FACC15', ['D. Costa', 'Cancelo', 'R. Dias', 'G. Inácio', 'N. Mendes', 'Vitinha', 'Bruno F.', 'B. Silva', 'C. Ronaldo', 'G. Ramos', 'R. Leão']],

  // 4..14 — Potências Mundiais
  ['sel_franca', 'França', 'FRA', 'Europa', 'selecoes', 92, '#1D4ED8', '#F8FAFC', 'SOLID', '#F8FAFC', '#DC2626', '#22C55E', '#FACC15', ['Maignan', 'Koundé', 'Saliba', 'Konaté', 'T. Hernánd.', 'Tchouaméni', 'Camavinga', 'Griezmann', 'Dembélé', 'Mbappé', 'Barcola']],
  ['sel_espanha', 'Espanha', 'ESP', 'Europa', 'selecoes', 92, '#DC2626', '#FACC15', 'SOLID', '#1E3A8A', '#DC2626', '#22C55E', '#FACC15', ['Unai Simón', 'Carvajal', 'Le Normand', 'Laporte', 'Cucurella', 'Rodri', 'Fabián R.', 'Pedri', 'Yamal', 'Morata', 'Nico W.']],
  ['sel_inglaterra', 'Inglaterra', 'ENG', 'Europa', 'selecoes', 90, '#F8FAFC', '#1E3A8A', 'SOLID', '#1E3A8A', '#F8FAFC', '#10B981', '#1E3A8A', ['Pickford', 'Walker', 'Stones', 'Guéhi', 'Shaw', 'Rice', 'Mainoo', 'Bellingham', 'Saka', 'Kane', 'Foden']],
  ['sel_alemanha', 'Alemanha', 'GER', 'Europa', 'selecoes', 90, '#F8FAFC', '#111827', 'SOLID', '#111827', '#F8FAFC', '#38BDF8', '#111827', ['Ter Stegen', 'Kimmich', 'Rüdiger', 'Tah', 'Mittelstädt', 'Kroos', 'Andrich', 'Musiala', 'Wirtz', 'Havertz', 'Sané']],
  ['sel_italia', 'Itália', 'ITA', 'Europa', 'selecoes', 87, '#1D4ED8', '#FFFFFF', 'SOLID', '#FFFFFF', '#1D4ED8', '#F97316', '#FFFFFF', ['Donnarumma', 'Di Lorenzo', 'Bastoni', 'Calafiori', 'Dimarco', 'Barella', 'Tonali', 'Pellegrini', 'Chiesa', 'Retegui', 'Zaccagni']],
  ['sel_holanda', 'Holanda', 'NED', 'Europa', 'selecoes', 88, '#F97316', '#111827', 'SOLID', '#111827', '#F97316', '#10B981', '#FFFFFF', ['Verbruggen', 'Dumfries', 'De Vrij', 'Van Dijk', 'Aké', 'Gravenberch', 'Reijnders', 'X. Simons', 'Frimpong', 'Depay', 'Gakpo']],
  ['sel_belgica', 'Bélgica', 'BEL', 'Europa', 'selecoes', 86, '#991B1B', '#FACC15', 'SOLID', '#111827', '#991B1B', '#38BDF8', '#FACC15', ['Casteels', 'Castagne', 'Faes', 'Theate', 'De Cuyper', 'Onana', 'Tielemans', 'De Bruyne', 'Bakayoko', 'Lukaku', 'Doku']],
  ['sel_uruguai', 'Uruguai', 'URU', 'América do Sul', 'selecoes', 87, '#38BDF8', '#111827', 'SOLID', '#111827', '#111827', '#F97316', '#FFFFFF', ['Rochet', 'Nández', 'Araújo', 'Giménez', 'Olivera', 'Ugarte', 'Valverde', 'De Arrasca.', 'Pellistri', 'Darwin N.', 'M. Araújo']],
  ['sel_colombia', 'Colômbia', 'COL', 'América do Sul', 'selecoes', 86, '#FACC15', '#DC2626', 'SOLID', '#1E3A8A', '#DC2626', '#10B981', '#DC2626', ['Vargas', 'Muñoz', 'D. Sánchez', 'Lucumí', 'Mojica', 'Lerma', 'R. Ríos', 'James R.', 'J. Arias', 'Córdoba', 'Luis Díaz']],
  ['sel_croacia', 'Croácia', 'CRO', 'Europa', 'selecoes', 85, '#F8FAFC', '#DC2626', 'HORIZONTAL', '#F8FAFC', '#1D4ED8', '#22C55E', '#1E3A8A', ['Livaković', 'Stanišić', 'Šutalo', 'Gvardiol', 'Sosa', 'Brozović', 'Kovačić', 'Modrić', 'Majer', 'Kramarić', 'Perišić']],
  ['sel_marrocos', 'Marrocos', 'MAR', 'África', 'selecoes', 85, '#B91C1C', '#15803D', 'HORIZONTAL', '#15803D', '#B91C1C', '#38BDF8', '#FFFFFF', ['Bono', 'Hakimi', 'Aguerd', 'Saïss', 'Mazraoui', 'Amrabat', 'Ounahi', 'B. Díaz', 'Ziyech', 'En-Nesyri', 'Abde']],

  // 15..30 — Europa (UEFA)
  ['sel_suica', 'Suíça', 'SUI', 'Europa', 'selecoes', 83, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#22C55E', '#FFFFFF', ['Sommer', 'Widmer', 'Akanji', 'Schär', 'Rodríguez', 'Xhaka', 'Freuler', 'Ndoye', 'Shaqiri', 'Embolo', 'Vargas']],
  ['sel_dinamarca', 'Dinamarca', 'DEN', 'Europa', 'selecoes', 83, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#0EA5E9', '#FFFFFF', ['Schmeichel', 'Bah', 'Andersen', 'Christen.', 'Mæhle', 'Hjulmand', 'Højbjerg', 'Eriksen', 'Skov Olsen', 'Højlund', 'Damsgaard']],
  ['sel_austria', 'Áustria', 'AUT', 'Europa', 'selecoes', 82, '#DC2626', '#FFFFFF', 'SOLID', '#FFFFFF', '#DC2626', '#10B981', '#FFFFFF', ['Pentz', 'Posch', 'Danso', 'Alaba', 'Mwene', 'Seiwald', 'Laimer', 'Sabitzer', 'Baumgart.', 'Arnautović', 'Schmid']],
  ['sel_turquia', 'Turquia', 'TUR', 'Europa', 'selecoes', 82, '#F8FAFC', '#DC2626', 'HORIZONTAL', '#F8FAFC', '#DC2626', '#22C55E', '#DC2626', ['Günok', 'Müldür', 'Demiral', 'Bardakcı', 'Kadıoğlu', 'Çalhanoğlu', 'Kökçü', 'Arda Güler', 'Kahveci', 'B. Yılmaz', 'Kenan Y.']],
  ['sel_polonia', 'Polônia', 'POL', 'Europa', 'selecoes', 81, '#F8FAFC', '#DC2626', 'SOLID', '#DC2626', '#F8FAFC', '#10B981', '#DC2626', ['Skorupski', 'Frankowski', 'Bednarek', 'Kiwior', 'Zalewski', 'Slisz', 'Zieliński', 'Szymański', 'Urbański', 'Lewandow.', 'Świderski']],
  ['sel_ucrania', 'Ucrânia', 'UKR', 'Europa', 'selecoes', 81, '#FACC15', '#1D4ED8', 'SOLID', '#FACC15', '#FACC15', '#22C55E', '#1D4ED8', ['Lunin', 'Konoplya', 'Zabarnyi', 'Matviyenko', 'Mykolenko', 'Stepanenko', 'Zinchenko', 'Sudakov', 'Tsygankov', 'Dovbyk', 'Mudryk']],
  ['sel_servia', 'Sérvia', 'SRB', 'Europa', 'selecoes', 81, '#B91C1C', '#1D4ED8', 'SOLID', '#B91C1C', '#B91C1C', '#0EA5E9', '#FACC15', ['Rajković', 'Milenković', 'Veljković', 'Pavlović', 'Živković', 'Lukić', 'S. Milink.', 'Tadić', 'Samardžić', 'Vlahović', 'Mitrović']],
  ['sel_escocia', 'Escócia', 'SCO', 'Europa', 'selecoes', 79, '#1E3A8A', '#FFFFFF', 'SOLID', '#FFFFFF', '#1E3A8A', '#F97316', '#FFFFFF', ['Gunn', 'Ralston', 'Souttar', 'Hanley', 'Robertson', 'Gilmour', 'McGinn', 'McTominay', 'Doak', 'Adams', 'Christie']],
  ['sel_noruega', 'Noruega', 'NOR', 'Europa', 'selecoes', 82, '#DC2626', '#1E3A8A', 'SOLID', '#FFFFFF', '#1E3A8A', '#22C55E', '#FFFFFF', ['Nyland', 'Ryerson', 'Ajer', 'Østigård', 'Wolfe', 'Berge', 'Thorstvedt', 'Ødegaard', 'Bobb', 'Haaland', 'Sørloth']],
  ['sel_suecia', 'Suécia', 'SWE', 'Europa', 'selecoes', 81, '#FACC15', '#1D4ED8', 'SOLID', '#1D4ED8', '#FACC15', '#10B981', '#1D4ED8', ['Johansson', 'Holm', 'Lindelöf', 'Hien', 'Gudmunds.', 'Bergvall', 'Ayari', 'Kulusevski', 'Elanga', 'Gyökeres', 'Isak']],
  ['sel_reptcheca', 'Rep. Tcheca', 'CZE', 'Europa', 'selecoes', 80, '#DC2626', '#1E3A8A', 'SOLID', '#DC2626', '#DC2626', '#38BDF8', '#FFFFFF', ['Staněk', 'Coufal', 'Holeš', 'Krejčí', 'Jurásek', 'Souček', 'Král', 'Provod', 'Černý', 'Schick', 'Hložek']],
  ['sel_hungria', 'Hungria', 'HUN', 'Europa', 'selecoes', 80, '#B91C1C', '#15803D', 'SOLID', '#FFFFFF', '#15803D', '#0EA5E9', '#FFFFFF', ['Gulácsi', 'Bolla', 'Orbán', 'Dárdai', 'Kerkez', 'Schäfer', 'Nagy', 'Szoboszlai', 'Sallai', 'Varga', 'Gazdag']],
  ['sel_grecia', 'Grécia', 'GRE', 'Europa', 'selecoes', 79, '#F8FAFC', '#1D4ED8', 'SASH', '#F8FAFC', '#1D4ED8', '#F97316', '#1D4ED8', ['Vlachodim.', 'Rota', 'Mavropanos', 'Koulierak.', 'Tsimikas', 'Siopis', 'Mantalos', 'Bakasetas', 'Masouras', 'Pavlidis', 'Tzolis']],
  ['sel_gales', 'País de Gales', 'WAL', 'Europa', 'selecoes', 78, '#DC2626', '#15803D', 'SOLID', '#FFFFFF', '#DC2626', '#22C55E', '#FFFFFF', ['Ward', 'Roberts', 'Rodon', 'Mepham', 'Williams', 'Ampadu', 'James', 'Wilson', 'Johnson', 'Moore', 'Ramsey']],
  ['sel_irlanda', 'Irlanda', 'IRL', 'Europa', 'selecoes', 76, '#15803D', '#FFFFFF', 'SOLID', '#FFFFFF', '#15803D', '#F59E0B', '#FFFFFF', ['Kelleher', 'Coleman', 'Collins', 'O\'Shea', 'Brady', 'Cullen', 'Knight', 'Azaz', 'Ogbene', 'Ferguson', 'Szmodics']],
  ['sel_romenia', 'Romênia', 'ROU', 'Europa', 'selecoes', 78, '#FACC15', '#1D4ED8', 'SOLID', '#FACC15', '#FACC15', '#10B981', '#1E3A8A', ['Niță', 'Rațiu', 'Drăgușin', 'Burcă', 'Bancu', 'M. Marin', 'R. Marin', 'Stanciu', 'Man', 'Drăguș', 'Mihăilă']],

  // 31..36 — América do Sul (CONMEBOL)
  ['sel_equador', 'Equador', 'ECU', 'América do Sul', 'selecoes', 83, '#FACC15', '#1E3A8A', 'SASH', '#1E3A8A', '#DC2626', '#22C55E', '#1E3A8A', ['Galíndez', 'Preciado', 'Torres', 'Pacho', 'Hincapié', 'M. Caicedo', 'Franco', 'K. Páez', 'Plata', 'Valencia', 'Sarmiento']],
  ['sel_chile', 'Chile', 'CHI', 'América do Sul', 'selecoes', 79, '#DC2626', '#FFFFFF', 'SOLID', '#1E3A8A', '#FFFFFF', '#0EA5E9', '#FFFFFF', ['Cortés', 'Loyola', 'Maripán', 'Díaz', 'Suazo', 'Echeverría', 'Vidal', 'Osorio', 'Cepeda', 'Vargas', 'A. Sánchez']],
  ['sel_paraguai', 'Paraguai', 'PAR', 'América do Sul', 'selecoes', 80, '#DC2626', '#FFFFFF', 'VERTICAL', '#1E3A8A', '#1E3A8A', '#22C55E', '#1E3A8A', ['R. Fernán.', 'Cáceres', 'G. Gómez', 'Alderete', 'Alonso', 'Cubas', 'Bobadilla', 'Almirón', 'Enciso', 'Sanabria', 'Sosa']],
  ['sel_peru', 'Peru', 'PER', 'América do Sul', 'selecoes', 77, '#F8FAFC', '#DC2626', 'SASH', '#F8FAFC', '#F8FAFC', '#10B981', '#DC2626', ['Gallese', 'Advíncula', 'Zambrano', 'Callens', 'López', 'Tapia', 'Cartagena', 'Quispe', 'Polo', 'Lapadula', 'Flores']],
  ['sel_venezuela', 'Venezuela', 'VEN', 'América do Sul', 'selecoes', 79, '#7F1D1D', '#FACC15', 'SOLID', '#7F1D1D', '#7F1D1D', '#0EA5E9', '#FACC15', ['Romo', 'Aramburu', 'Osorio', 'Ferraresi', 'Navarro', 'J. Martí.', 'Herrera', 'Savarino', 'Soteldo', 'Rondón', 'Machís']],
  ['sel_bolivia', 'Bolívia', 'BOL', 'América do Sul', 'selecoes', 74, '#15803D', '#FFFFFF', 'SOLID', '#FFFFFF', '#15803D', '#F97316', '#FFFFFF', ['Viscarra', 'Medina', 'Haquín', 'Suárez', 'Sagredo', 'Cuéllar', 'Villamil', 'Terceros', 'Vaca', 'Algarañaz', 'Chávez']],

  // 37..40 — América do Norte & Central (CONCACAF)
  ['sel_eua', 'Estados Unidos', 'USA', 'América do Norte', 'selecoes', 83, '#F8FAFC', '#1E3A8A', 'HORIZONTAL', '#1E3A8A', '#F8FAFC', '#10B981', '#DC2626', ['Turner', 'Dest', 'Richards', 'Ream', 'Robinson', 'Adams', 'McKennie', 'Musah', 'Weah', 'Balogun', 'Pulisic']],
  ['sel_mexico', 'México', 'MEX', 'América do Norte', 'selecoes', 82, '#15803D', '#DC2626', 'SOLID', '#FFFFFF', '#DC2626', '#F97316', '#FFFFFF', ['Malagón', 'J. Sánchez', 'Montes', 'Vásquez', 'Gallardo', 'E. Álvarez', 'Chávez', 'Pineda', 'Vega', 'Giménez', 'Lozano']],
  ['sel_canada', 'Canadá', 'CAN', 'América do Norte', 'selecoes', 81, '#DC2626', '#FFFFFF', 'SOLID', '#DC2626', '#DC2626', '#38BDF8', '#FFFFFF', ['Crépeau', 'Johnston', 'Bombito', 'Cornelius', 'Davies', 'Eustáquio', 'Koné', 'Buchanan', 'Shaffel.', 'David', 'Larin']],
  ['sel_costarica', 'Costa Rica', 'CRC', 'América Central', 'selecoes', 75, '#DC2626', '#1E3A8A', 'SOLID', '#1E3A8A', '#FFFFFF', '#22C55E', '#FFFFFF', ['Sequeira', 'Quirós', 'Vargas', 'Calvo', 'Mora', 'Galo', 'Brenes', 'Aguilera', 'Campbell', 'Ugalde', 'Alcócer']],

  // 41..47 — África (CAF)
  ['sel_senegal', 'Senegal', 'SEN', 'África', 'selecoes', 84, '#F8FAFC', '#15803D', 'SOLID', '#F8FAFC', '#15803D', '#F97316', '#15803D', ['É. Mendy', 'Diatta', 'Koulibaly', 'Niakhaté', 'Jakobs', 'I. Gueye', 'P. Sarr', 'H. Diallo', 'I. Sarr', 'N. Jackson', 'Mané']],
  ['sel_nigeria', 'Nigéria', 'NGA', 'África', 'selecoes', 83, '#16A34A', '#FFFFFF', 'VERTICAL', '#FFFFFF', '#16A34A', '#F59E0B', '#FFFFFF', ['Nwabali', 'Aina', 'Ekong', 'Bassey', 'Onyemaechi', 'Ndidi', 'Onyeka', 'Iwobi', 'Chukwueze', 'Osimhen', 'Lookman']],
  ['sel_egito', 'Egito', 'EGY', 'África', 'selecoes', 82, '#DC2626', '#111827', 'SOLID', '#FFFFFF', '#111827', '#10B981', '#FFFFFF', ['El Shenawy', 'Hany', 'Abdelmon.', 'Rabia', 'Hamdi', 'Attia', 'Elneny', 'Ashour', 'Salah', 'M. Mohamed', 'Marmoush']],
  ['sel_costamarfim', 'Costa do Marfim', 'CIV', 'África', 'selecoes', 83, '#F97316', '#15803D', 'SOLID', '#FFFFFF', '#F97316', '#0EA5E9', '#FFFFFF', ['Y. Fofana', 'Singo', 'Kossounou', 'Ndicka', 'Konan', 'Kessié', 'Sangaré', 'S. Fofana', 'Pépé', 'Haller', 'Adingra']],
  ['sel_camaroes', 'Camarões', 'CMR', 'África', 'selecoes', 80, '#15803D', '#DC2626', 'SOLID', '#DC2626', '#FACC15', '#38BDF8', '#FACC15', ['Onana', 'Tchatchoua', 'Castelletto', 'Ngadeu', 'Tolo', 'Baleba', 'Anguissa', 'Hongla', 'Mbeumo', 'Aboubakar', 'Nkoudou']],
  ['sel_argelia', 'Argélia', 'ALG', 'África', 'selecoes', 81, '#F8FAFC', '#15803D', 'SOLID', '#F8FAFC', '#15803D', '#F97316', '#15803D', ['Mandrea', 'Atal', 'Mandi', 'Bensebaini', 'Aït-Nouri', 'Bentaleb', 'Bennacer', 'Aouar', 'Mahrez', 'Bounedjah', 'Amoura']],
  ['sel_gana', 'Gana', 'GHA', 'África', 'selecoes', 79, '#F8FAFC', '#111827', 'SOLID', '#F8FAFC', '#F8FAFC', '#10B981', '#111827', ['Ati-Zigi', 'Lamptey', 'Salisu', 'Djiku', 'Mensah', 'Partey', 'Kudus', 'Samed', 'I. Williams', 'J. Ayew', 'Semenyo']],

  // 48..50 — Ásia & Oceania (AFC)
  ['sel_japao', 'Japão', 'JPN', 'Ásia', 'selecoes', 84, '#1E3A8A', '#38BDF8', 'SOLID', '#1E3A8A', '#1E3A8A', '#F97316', '#FFFFFF', ['Suzuki', 'Sugawara', 'Itakura', 'Tomiyasu', 'Ito', 'Endo', 'Morita', 'Kubo', 'Doan', 'Ueda', 'Mitoma']],
  ['sel_coreiadosul', 'Coreia do Sul', 'KOR', 'Ásia', 'selecoes', 83, '#DC2626', '#1E3A8A', 'SOLID', '#111827', '#DC2626', '#22C55E', '#FFFFFF', ['Jo Hyeon', 'Seol Y.', 'Kim Min-Jae', 'Kim Young', 'Lee Myung', 'Hwang In', 'Park Y.', 'Lee Kang-In', 'Lee Jae-S.', 'Cho Gue-S.', 'Son H.M.']],
  ['sel_australia', 'Austrália', 'AUS', 'Oceania', 'selecoes', 79, '#FACC15', '#15803D', 'SOLID', '#15803D', '#FFFFFF', '#0EA5E9', '#15803D', ['Ryan', 'Miller', 'Souttar', 'Rowles', 'Behich', 'Irvine', 'Baccus', 'McGree', 'Boyle', 'Duke', 'Goodwin']],
];

export const ALL_TEAMS: TeamKit[] = [...RAW_CLUBS, ...RAW_NATIONAL_TEAMS].map((r) => ({
  id: r[0],
  name: r[1],
  shortName: r[2],
  city: r[3],
  leagueId: r[4],
  rating: r[5],
  primary: r[6],
  secondary: r[7],
  stripe: r[8],
  shorts: r[9],
  socks: r[10],
  gkColor: r[11],
  numberColor: r[12],
  playerNames: r[13] ?? generateRoster(r[4], r[0]),
}));

const TEAMS_BY_ID: Record<string, TeamKit> = Object.fromEntries(
  ALL_TEAMS.map((t) => [t.id, t])
);

export function getTeamById(id: string): TeamKit {
  return TEAMS_BY_ID[id] ?? ALL_TEAMS[0];
}

export function getCompetitionById(id: CompetitionId): CompetitionInfo {
  return COMPETITIONS.find((c) => c.id === id) ?? COMPETITIONS[0];
}

// Full 32-club (CONMEBOL) and 36-club (UEFA) continental tournament pools
const TOURNAMENT_POOLS: Record<'libertadores' | 'sudamericana' | 'champions' | 'europa', string[]> = {
  libertadores: [
    'flamengo', 'palmeiras', 'botafogo', 'atleticomg', 'saopaulo', 'corinthians', 'inter_br', 'fortaleza',
    'river', 'boca', 'racing', 'velez', 'talleres', 'estudiantes', 'sanlorenzo',
    'colocolo', 'uchile', 'ucatolica', 'palestino',
    'atlnacional', 'millonarios', 'junior', 'tolima', 'bucaramanga',
    'ldu', 'idv', 'barcelonasc', 'aucas',
    'bolivar', 'strongest', 'alwaysready', 'sanantonio',
  ],
  sudamericana: [
    'cruzeiro', 'gremio', 'fluminense', 'bahia', 'vasco', 'santos', 'athleticopr', 'bragantino',
    'independiente', 'huracan', 'lanus', 'argentinos', 'newells', 'rosario', 'defensa', 'godoycruz',
    'uespanola', 'everton_chi', 'coquimbo', 'huachipato',
    'americacali', 'santafe', 'medellin', 'depcali', 'oncecaldas',
    'emelec', 'elnacional', 'ucatoecu',
    'wilstermann', 'blooming', 'oriente', 'aurora',
  ],
  champions: [
    'realmadrid', 'barcelona', 'atletico', 'bilbao', 'sociedad', 'girona', 'villarreal',
    'mancity', 'liverpool', 'arsenal', 'chelsea', 'astonvilla', 'newcastle', 'tottenham',
    'bayern', 'leverkusen', 'dortmund', 'leipzig', 'stuttgart', 'frankfurt',
    'inter', 'juventus', 'milan', 'napoli', 'atalanta', 'roma', 'bologna',
    'sporting', 'benfica', 'porto', 'braga', 'vitoria',
    'psv', 'feyenoord', 'ajax', 'az',
  ],
  europa: [
    'sevilla', 'betis', 'valencia', 'osasuna', 'celta', 'mallorca', 'getafe',
    'manutd', 'brighton', 'westham', 'crystalpalace', 'fulham', 'brentford', 'nottingham',
    'wolfsburg', 'freiburg', 'hoffenheim', 'gladbach', 'bremen', 'unionberlin',
    'lazio', 'fiorentina', 'torino', 'udinese', 'genoa', 'monza',
    'famalicao', 'moreirense', 'boavista', 'rioave', 'santaclara',
    'twente', 'utrecht', 'heerenveen', 'gaeagles', 'nec',
  ],
};

export function getTeamsForCompetition(compId: CompetitionId): TeamKit[] {
  if (compId === 'libertadores' || compId === 'sudamericana' || compId === 'champions' || compId === 'europa') {
    return TOURNAMENT_POOLS[compId].map((id) => getTeamById(id));
  }
  return ALL_TEAMS.filter((t) => t.leagueId === compId);
}

/**
 * Generates a balanced single round-robin schedule (Berger circle method) for Master League.
 */
export function generateRoundRobinFixtures(teamIds: string[]): Array<Array<[string, string]>> {
  const list = [...teamIds];
  if (list.length % 2 === 1) list.push('__BYE__');
  const n = list.length;
  const rounds = n - 1;
  const half = n / 2;
  const result: Array<Array<[string, string]>> = [];

  for (let r = 0; r < rounds; r++) {
    const matches: Array<[string, string]> = [];
    for (let i = 0; i < half; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a !== '__BYE__' && b !== '__BYE__') {
        matches.push(r % 2 === 0 ? [a, b] : [b, a]);
      }
    }
    result.push(matches);
    const last = list.pop()!;
    list.splice(1, 0, last);
  }
  return result;
}

export function sortStandings(rows: StandingRow[]): StandingRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdB = b.gf - b.ga;
    const gdA = a.gf - a.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return b.won - a.won;
  });
}

export function createTransferMarket(season: number): TransferTarget[] {
  const pool: Array<[string, TransferTarget['role'], number, number]> = [
    ['Endrick Jr.', 'ATK', 2, 18],
    ['J. Alvarez', 'ATK', 3, 28],
    ['V. Gyökeres', 'ATK', 3, 30],
    ['E. Camavinga', 'MID', 2, 22],
    ['G. Veiga', 'MID', 2, 16],
    ['F. Wirtz', 'MID', 3, 32],
    ['A. Bastoni', 'DEF', 2, 20],
    ['W. Pacho', 'DEF', 1, 12],
    ['G. Mamard.', 'GK', 2, 15],
    ['L. Chevalier', 'GK', 1, 11],
  ];
  return pool.map(([name, role, ratingBoost, price], i) => ({
    id: `tr_s${season}_${i}`,
    name,
    role,
    ratingBoost,
    price,
    bought: false,
  }));
}

export function createNewMasterLeague(leagueId: CompetitionId, teamId: string): MasterLeagueSave {
  const teams = getTeamsForCompetition(leagueId);
  const ensuredTeams = teams.some((t) => t.id === teamId) ? teams : [getTeamById(teamId), ...teams];
  const ids = ensuredTeams.map((t) => t.id);
  const standings: StandingRow[] = ids.map((id) => ({
    teamId: id,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    points: 0,
  }));
  return {
    leagueId,
    teamId,
    season: 1,
    round: 0,
    budget: 35,
    teamBonusRating: 0,
    standings,
    fixtures: generateRoundRobinFixtures(ids),
    transfers: createTransferMarket(1),
    titles: 0,
  };
}

export function simulateMatchScore(homeRating: number, awayRating: number): [number, number] {
  const diff = (homeRating - awayRating) / 14;
  const hLambda = Math.max(0.4, 1.45 + diff);
  const aLambda = Math.max(0.35, 1.15 - diff);
  const sample = (lam: number) => {
    let goals = 0;
    for (let i = 0; i < 6; i++) {
      if (Math.random() < lam / 6) goals++;
    }
    return goals;
  };
  return [sample(hLambda), sample(aLambda)];
}

export function applyFixtureResult(
  standings: StandingRow[],
  homeId: string,
  awayId: string,
  homeGoals: number,
  awayGoals: number
): StandingRow[] {
  return standings.map((row) => {
    if (row.teamId !== homeId && row.teamId !== awayId) return row;
    const isHome = row.teamId === homeId;
    const gf = isHome ? homeGoals : awayGoals;
    const ga = isHome ? awayGoals : homeGoals;
    const won = gf > ga ? 1 : 0;
    const drawn = gf === ga ? 1 : 0;
    const lost = gf < ga ? 1 : 0;
    return {
      ...row,
      played: row.played + 1,
      won: row.won + won,
      drawn: row.drawn + drawn,
      lost: row.lost + lost,
      gf: row.gf + gf,
      ga: row.ga + ga,
      points: row.points + won * 3 + drawn,
    };
  });
}

export function buildCupOpponentsForComp(compId: CompetitionId, homeTeamId: string): TeamKit[] {
  const pool = getTeamsForCompetition(compId).filter((t) => t.id !== homeTeamId);
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 3);
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function applyKitVariant(team: TeamKit, variant: KitVariant): TeamKit {
  if (variant === 'HOME') return team;

  const primaryLum = hexLuminance(team.primary);
  const secondaryLum = hexLuminance(team.secondary);

  if (variant === 'AWAY') {
    const useLightBase = primaryLum < 0.62;
    const primary = useLightBase
      ? '#F4F6F8'
      : secondaryLum < 0.55
      ? team.secondary
      : '#162032';
    const secondary = useLightBase ? team.primary : '#F4F6F8';
    const numColor = useLightBase
      ? primaryLum < 0.55
        ? team.primary
        : '#111827'
      : '#F8FAFC';
    const shorts = useLightBase ? team.primary : '#0F172A';
    return {
      ...team,
      primary,
      secondary,
      stripe: team.stripe === 'VERTICAL' || team.stripe === 'SASH' ? 'SASH' : 'SOLID',
      shorts,
      socks: '#F4F6F8',
      numberColor: numColor,
      gkColor: team.gkColor === '#10B981' ? '#F59E0B' : '#10B981',
    };
  }

  // THIRD — sleek obsidian/dark or electric accent alternate kit
  const isVeryDarkPrimary = primaryLum < 0.14;
  const primary = isVeryDarkPrimary ? '#12363A' : '#151A22';
  const accent = primaryLum > 0.35 && primaryLum < 0.85 ? team.primary : '#F5B700';
  return {
    ...team,
    primary,
    secondary: accent,
    stripe: 'HORIZONTAL',
    shorts: isVeryDarkPrimary ? '#0D2629' : '#0F131A',
    socks: accent,
    numberColor: accent,
    gkColor: '#A855F7',
  };
}
