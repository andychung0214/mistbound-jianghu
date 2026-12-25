import {Component, ElementRef, inject, Input} from '@angular/core';
import {createElement, Sword, Swords, Axe, Volume2, VolumeX, Maximize, Minimize, Settings, ScrollText, BookOpenText, BookOpen, Compass, Feather, CircleHelp, ChevronLeft, ChevronRight, ChevronDown, X, Dices, Minus, Plus, ArrowLeft, Shield, Map, MapPin, Backpack, Coins, UserRound, Flame, Hand, Zap, Save, Download, Upload, Gem, Gift, ShieldCheck, MountainSnow, Crosshair, Heart, FlaskRound, Sun, Moon, Trophy, Castle, MessageCircle, Hourglass, RotateCcw, Check, ChevronsRight, Home, Eye, Wind} from 'lucide';
const symbols={Sword,Swords,Axe,Volume2,VolumeX,Maximize,Minimize,Settings,ScrollText,BookOpenText,BookOpen,Compass,Feather,CircleHelp,ChevronLeft,ChevronRight,ChevronDown,X,Dices,Minus,Plus,ArrowLeft,Shield,Map,MapPin,Backpack,Coins,UserRound,Flame,Hand,Zap,Save,Download,Upload,Gem,Gift,ShieldCheck,MountainSnow,Crosshair,Heart,FlaskRound,Sun,Moon,Trophy,Castle,MessageCircle,Hourglass,RotateCcw,Check,ChevronsRight,Home,Eye,Wind};
@Component({selector:'i-g',template:'',host:{'aria-hidden':'true'}})
export class Icon {
 private host=inject(ElementRef<HTMLElement>);
 @Input() set name(value:string) {
   this.host.nativeElement.replaceChildren(createElement(symbols[value as keyof typeof symbols]||symbols.Gem,{width:'100%',height:'100%','stroke-width':1.6}));
 }
}
