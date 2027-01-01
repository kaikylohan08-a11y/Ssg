export type CelebrationMotion =
  | 'SIUU'
  | 'PUNCH_AIR'
  | 'MESSI_SKY'
  | 'KNEE_SLIDE'
  | 'AIRPLANE'
  | 'SAMBA'
  | 'HEART'
  | 'ICE_COLD'
  | 'STATUE'
  | 'FLEX'
  | 'ROBOT'
  | 'BOW'
  | 'CRADLE'
  | 'BOX'
  | 'GOLF'
  | 'BELLY_SLIDE'
  | 'SILENCE'
  | 'BACKFLIP'
  | 'CAPOEIRA'
  | 'MOONWALK'
  | 'SALUTE'
  | 'PRAY'
  | 'ROAR'
  | 'SPIN_JUMP'
  | 'RUN_ARMS'
  | 'SWIM'
  | 'CLAP';

export type CelebrationCamStyle =
  | 'ORBIT_LOW'
  | 'ORBIT_HERO'
  | 'DOLLY_CLOSE'
  | 'SWEEP_CORNER'
  | 'TOP_SPIN'
  | 'SIDE_TRACK';

export interface GoalCelebration {
  id: number;
  name: string;
  motion: CelebrationMotion;
  camStyle: CelebrationCamStyle;
  speed: number;
  moveSpeed: number;
  huddleTeammates: boolean;
  exclusive?: boolean;
}

export const CELEBRATIONS: GoalCelebration[] = [
  { id: 1, name: 'Siuuu!', motion: 'SIUU', camStyle: 'ORBIT_HERO', speed: 1.0, moveSpeed: 3.4, huddleTeammates: false, exclusive: true },
  { id: 2, name: 'Joelhos na Grama', motion: 'KNEE_SLIDE', camStyle: 'ORBIT_LOW', speed: 1.0, moveSpeed: 4.5, huddleTeammates: true },
  { id: 3, name: 'Aviãozinho', motion: 'AIRPLANE', camStyle: 'SIDE_TRACK', speed: 1.1, moveSpeed: 5.8, huddleTeammates: false },
  { id: 4, name: 'Samba no Pé', motion: 'SAMBA', camStyle: 'DOLLY_CLOSE', speed: 1.2, moveSpeed: 0.4, huddleTeammates: true },
  { id: 5, name: 'Coração pra Torcida', motion: 'HEART', camStyle: 'DOLLY_CLOSE', speed: 1.0, moveSpeed: 0.8, huddleTeammates: false },
  { id: 6, name: 'Rei do Gelo (Cold)', motion: 'ICE_COLD', camStyle: 'ORBIT_HERO', speed: 0.9, moveSpeed: 0.3, huddleTeammates: false },
  { id: 7, name: 'Pose de Estátua', motion: 'STATUE', camStyle: 'ORBIT_HERO', speed: 0.8, moveSpeed: 0.0, huddleTeammates: false },
  { id: 8, name: 'Músculos Monstro', motion: 'FLEX', camStyle: 'DOLLY_CLOSE', speed: 1.0, moveSpeed: 0.2, huddleTeammates: false },
  { id: 9, name: 'Dança do Robô', motion: 'ROBOT', camStyle: 'ORBIT_LOW', speed: 1.15, moveSpeed: 0.3, huddleTeammates: true },
  { id: 10, name: 'Reverência Real', motion: 'BOW', camStyle: 'ORBIT_HERO', speed: 0.9, moveSpeed: 0.2, huddleTeammates: false },
  { id: 11, name: 'Bebê no Colo', motion: 'CRADLE', camStyle: 'DOLLY_CLOSE', speed: 1.0, moveSpeed: 0.6, huddleTeammates: true },
  { id: 12, name: 'Boxeador Nocaute', motion: 'BOX', camStyle: 'ORBIT_LOW', speed: 1.35, moveSpeed: 0.5, huddleTeammates: false },
  { id: 13, name: 'Tacada de Golf', motion: 'GOLF', camStyle: 'SWEEP_CORNER', speed: 1.0, moveSpeed: 0.0, huddleTeammates: false },
  { id: 14, name: 'Mergulho Peixinho', motion: 'BELLY_SLIDE', camStyle: 'ORBIT_LOW', speed: 1.0, moveSpeed: 5.2, huddleTeammates: false },
  { id: 15, name: 'Silêncio no Estádio', motion: 'SILENCE', camStyle: 'DOLLY_CLOSE', speed: 0.9, moveSpeed: 1.4, huddleTeammates: false },
  { id: 16, name: 'Salto Mortal', motion: 'BACKFLIP', camStyle: 'ORBIT_HERO', speed: 1.1, moveSpeed: 1.8, huddleTeammates: false },
  { id: 17, name: 'Ginga de Capoeira', motion: 'CAPOEIRA', camStyle: 'TOP_SPIN', speed: 1.25, moveSpeed: 0.8, huddleTeammates: true },
  { id: 18, name: 'Moonwalk', motion: 'MOONWALK', camStyle: 'SIDE_TRACK', speed: 1.1, moveSpeed: -2.2, huddleTeammates: false },
  { id: 19, name: 'Continência Militar', motion: 'SALUTE', camStyle: 'ORBIT_HERO', speed: 0.9, moveSpeed: 0.2, huddleTeammates: false },
  { id: 20, name: 'Agradecer ao Céu', motion: 'PRAY', camStyle: 'ORBIT_LOW', speed: 0.85, moveSpeed: 0.0, huddleTeammates: false },
  { id: 21, name: 'Rugido do Leão', motion: 'ROAR', camStyle: 'DOLLY_CLOSE', speed: 1.2, moveSpeed: 0.6, huddleTeammates: true },
  { id: 22, name: 'Giro 360° no Ar', motion: 'SPIN_JUMP', camStyle: 'TOP_SPIN', speed: 1.2, moveSpeed: 1.6, huddleTeammates: false },
  { id: 23, name: 'Correndo pra Torcida', motion: 'RUN_ARMS', camStyle: 'SWEEP_CORNER', speed: 1.1, moveSpeed: 6.2, huddleTeammates: true },
  { id: 24, name: 'Nadando no Gramado', motion: 'SWIM', camStyle: 'ORBIT_LOW', speed: 1.25, moveSpeed: 4.0, huddleTeammates: false },
  { id: 25, name: 'Aplauso à Arquibancada', motion: 'CLAP', camStyle: 'ORBIT_HERO', speed: 1.1, moveSpeed: 1.2, huddleTeammates: true },
  { id: 26, name: 'Flecha Certeira', motion: 'GOLF', camStyle: 'DOLLY_CLOSE', speed: 1.2, moveSpeed: 0.4, huddleTeammates: false },
  { id: 27, name: 'Mãos na Orelha', motion: 'SILENCE', camStyle: 'ORBIT_HERO', speed: 1.0, moveSpeed: 2.2, huddleTeammates: false },
  { id: 28, name: 'Passinho do Cria', motion: 'SAMBA', camStyle: 'ORBIT_LOW', speed: 1.4, moveSpeed: 0.9, huddleTeammates: true },
  { id: 29, name: 'Bate no Peito', motion: 'ROAR', camStyle: 'DOLLY_CLOSE', speed: 1.05, moveSpeed: 0.3, huddleTeammates: true },
  { id: 30, name: 'Beijo no Escudo', motion: 'HEART', camStyle: 'DOLLY_CLOSE', speed: 0.95, moveSpeed: 1.8, huddleTeammates: false },
  { id: 31, name: 'Escorregada Dupla', motion: 'KNEE_SLIDE', camStyle: 'SWEEP_CORNER', speed: 1.15, moveSpeed: 5.0, huddleTeammates: true },
  { id: 32, name: 'Pose Imperial', motion: 'STATUE', camStyle: 'ORBIT_LOW', speed: 0.85, moveSpeed: 0.0, huddleTeammates: false },
  { id: 33, name: 'Chuva de Socos', motion: 'BOX', camStyle: 'SIDE_TRACK', speed: 1.5, moveSpeed: 1.2, huddleTeammates: false },
  { id: 34, name: 'Olho no Pulso', motion: 'ICE_COLD', camStyle: 'DOLLY_CLOSE', speed: 1.05, moveSpeed: 0.2, huddleTeammates: false },
  { id: 35, name: 'Turbina Supersônica', motion: 'AIRPLANE', camStyle: 'ORBIT_HERO', speed: 1.3, moveSpeed: 6.5, huddleTeammates: false },
  { id: 36, name: 'Arrocha na Linha', motion: 'SAMBA', camStyle: 'SIDE_TRACK', speed: 1.1, moveSpeed: 0.6, huddleTeammates: true },
  { id: 37, name: 'Duplo Mortal', motion: 'BACKFLIP', camStyle: 'TOP_SPIN', speed: 1.35, moveSpeed: 1.4, huddleTeammates: false },
  { id: 38, name: 'Abraço Coletivo', motion: 'RUN_ARMS', camStyle: 'ORBIT_HERO', speed: 1.0, moveSpeed: 2.2, huddleTeammates: true },
  { id: 39, name: 'Soldado de Elite', motion: 'SALUTE', camStyle: 'DOLLY_CLOSE', speed: 1.0, moveSpeed: 0.0, huddleTeammates: false },
  { id: 40, name: 'Reza de Campeão', motion: 'PRAY', camStyle: 'ORBIT_HERO', speed: 0.9, moveSpeed: 0.0, huddleTeammates: false },
  { id: 41, name: 'Samba da Virada', motion: 'CAPOEIRA', camStyle: 'ORBIT_LOW', speed: 1.15, moveSpeed: 1.0, huddleTeammates: true },
  { id: 42, name: 'Soco no Ar', motion: 'PUNCH_AIR', camStyle: 'ORBIT_HERO', speed: 1.05, moveSpeed: 3.0, huddleTeammates: true, exclusive: true },
  { id: 43, name: 'Surfista no Gramado', motion: 'BELLY_SLIDE', camStyle: 'SIDE_TRACK', speed: 1.1, moveSpeed: 4.8, huddleTeammates: false },
  { id: 44, name: 'Robô Travadão', motion: 'ROBOT', camStyle: 'DOLLY_CLOSE', speed: 1.0, moveSpeed: 0.1, huddleTeammates: false },
  { id: 45, name: 'Hulk Esmaga', motion: 'FLEX', camStyle: 'ORBIT_LOW', speed: 1.15, moveSpeed: 0.4, huddleTeammates: true },
  { id: 46, name: 'Toca Aqui, Torcida!', motion: 'CLAP', camStyle: 'SWEEP_CORNER', speed: 1.2, moveSpeed: 2.8, huddleTeammates: true },
  { id: 47, name: 'Reverência ao Público', motion: 'BOW', camStyle: 'DOLLY_CLOSE', speed: 1.0, moveSpeed: 0.3, huddleTeammates: false },
  { id: 48, name: 'Dança do Deslize', motion: 'MOONWALK', camStyle: 'ORBIT_HERO', speed: 1.25, moveSpeed: -2.0, huddleTeammates: false },
  { id: 49, name: 'Nado Borboleta', motion: 'SWIM', camStyle: 'TOP_SPIN', speed: 1.1, moveSpeed: 3.6, huddleTeammates: false },
  { id: 50, name: 'Apontando ao Céu', motion: 'MESSI_SKY', camStyle: 'DOLLY_CLOSE', speed: 1.0, moveSpeed: 2.4, huddleTeammates: false, exclusive: true },
];

const GENERAL_CELEBRATIONS = CELEBRATIONS.filter((c) => !c.exclusive);

function normalizeCelebrationScorer(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function pickRandomCelebration(scorerName?: string): GoalCelebration {
  if (scorerName) {
    const key = normalizeCelebrationScorer(scorerName);
    if (key.includes('neymar')) {
      return CELEBRATIONS.find((c) => c.motion === 'PUNCH_AIR') ?? GENERAL_CELEBRATIONS[0];
    }
    if (key.includes('messi')) {
      return CELEBRATIONS.find((c) => c.motion === 'MESSI_SKY') ?? GENERAL_CELEBRATIONS[0];
    }
    if (key.includes('cristiano') || key === 'cronaldo' || key === 'ronaldo' || key === 'cr7') {
      return CELEBRATIONS.find((c) => c.motion === 'SIUU') ?? GENERAL_CELEBRATIONS[0];
    }
  }
  return GENERAL_CELEBRATIONS[Math.floor(Math.random() * GENERAL_CELEBRATIONS.length)];
}
