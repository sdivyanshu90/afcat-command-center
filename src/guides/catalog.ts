import ga from './ga.json';
import en from './en.json';
import num from './num.json';
import rea from './rea.json';
import type { Subject } from '../types';

export type Guide = {
  prerequisite:string;
  idea:string;
  example:string;
  steps:string;
  watch:string;
  prompt:string;
  answer:string;
  url?:string;
};

export const guides:Record<Subject,Record<string, Guide>> = {ga,en,num,rea};
