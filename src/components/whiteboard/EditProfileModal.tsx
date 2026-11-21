import React, { useState } from 'react';
import { Check, User, Sparkles, Pipette } from '@/components/ui/icons';
import {
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  ResponsiveModalRoot,
  ResponsiveModalContent,
} from '@/components/ui/responsive-modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { CurrentUser } from '@/types/board';
import { USER_COLOR_PRESETS, getContrastTextColor } from '@/utils/colors';
import {
  PRESET_AVATARS,
  extractBotIdFromUrl,
  type AvatarPreset,
} from '@/utils/avatarPresets';

interface EditProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUser: CurrentUser;
  onSave: (newName: string, newColor: string, newPhotoURL?: string | null) => Promise<void> | void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  open,
  onOpenChange,
  currentUser,
  onSave,
}) => {
  const [name, setName] = useState(currentUser.displayName || '');
  const [color, setColor] = useState(currentUser.color || USER_COLOR_PRESETS[10].value);
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(currentUser.photoURL || null);
  const [isSaving, setIsSaving] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);

  // Sincroniza estado inicial na abertura do modal durante a renderização (padrão oficial React)
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setName(currentUser.displayName || '');
      setColor(currentUser.color || USER_COLOR_PRESETS[10].value);
      setSelectedAvatar(currentUser.photoURL || null);
      setIsSaving(false);
    }
  }

  const isGoogleUser = !currentUser.isAnonymous;
  const selectedBotId = extractBotIdFromUrl(selectedAvatar);

  const handleSelectBot = (preset: AvatarPreset) => {
    setSelectedAvatar(preset.url);
  };

  const handleColorChange = (newColor: string) => {
    setColor(newColor);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSaving) return;

    const trimmed = name.trim();
    if (!isGoogleUser && !trimmed) return;

    try {
      setIsSaving(true);
      await onSave(
        isGoogleUser ? currentUser.displayName : trimmed,
        color,
        isGoogleUser ? currentUser.photoURL : selectedAvatar
      );
      onOpenChange(false);
    } catch (err) {
      console.error('Erro ao salvar perfil:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const trimmedName = isGoogleUser ? currentUser.displayName : name.trim();
  const effectivePhotoURL = isGoogleUser ? currentUser.photoURL : selectedAvatar;
  const initial = (trimmedName || 'Você').charAt(0).toUpperCase();

  const hasChanges = isGoogleUser
    ? color.toLowerCase() !== (currentUser.color || '').toLowerCase()
    : trimmedName !== currentUser.displayName ||
      color.toLowerCase() !== (currentUser.color || '').toLowerCase() ||
      selectedAvatar !== (currentUser.photoURL || null);

  const isPresetColor = USER_COLOR_PRESETS.some(
    (c) => c.value.toLowerCase() === color.toLowerCase()
  );

  return (
    <ResponsiveModalRoot open={open} onOpenChange={onOpenChange}>
      <ResponsiveModalContent className="sm:max-w-[460px] p-6 rounded-2xl shadow-xl border-border bg-card">
        <DialogHeader className="space-y-1.5 text-left">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <User className="size-4" />
            </div>
            <DialogTitle className="text-base font-bold text-foreground">
              {isGoogleUser ? 'Personalizar Cor do Cursor' : 'Personalizar Perfil & Avatar'}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {isGoogleUser
              ? 'Escolha sua cor exclusiva de presença e cursor para se destacar no quadro. Seu nome e foto são mantidos pela sua Conta Google.'
              : 'Escolha seu avatar e personalize seu nome e cor de presença no quadro.'}
          </DialogDescription>
        </DialogHeader>

        {/* Pré-visualização ao vivo do Avatar e Cursor */}
        <div className="p-3.5 rounded-xl border border-border/80 bg-muted/30 flex items-center gap-3">
          <Avatar className="size-14 sm:size-15 ring-2 ring-background shadow-xs transition-transform">
            {effectivePhotoURL ? (
              <AvatarImage
                src={effectivePhotoURL}
                alt={trimmedName}
                referrerPolicy="no-referrer"
              />
            ) : null}
            <AvatarFallback
              className="text-white text-base font-bold transition-colors"
              style={{
                backgroundColor: color,
                color: getContrastTextColor(color),
              }}
            >
              {initial}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-sm font-semibold text-foreground truncate block">
                {trimmedName || 'Seu nome'}
              </span>
              {isGoogleUser ? (
                <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-medium border-blue-500/30 text-blue-600 dark:text-blue-400 shrink-0 gap-1">
                  <svg className="size-2.5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                  </svg>
                  <span>Google</span>
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-medium shrink-0">
                  Convidado
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Sparkles className="size-3 text-amber-500 shrink-0" />
              <span>Avatar e cor ativos na presença e no cursor</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Campo de Nome (Exibido EXCLUSIVAMENTE para contas de Convidado) */}
          {!isGoogleUser && (
            <div className="space-y-1.5">
              <label
                htmlFor="edit-display-name-input"
                className="text-xs font-semibold text-foreground flex items-center justify-between"
              >
                <span>Nome de Exibição</span>
                <span className="text-[10px] text-muted-foreground font-normal">
                  {name.length}/30 caracteres
                </span>
              </label>
              <Input
                id="edit-display-name-input"
                type="text"
                value={name}
                maxLength={30}
                onChange={(e) => setName(e.target.value)}
                placeholder="Digite seu nome ou apelido..."
                className="h-9 text-xs rounded-lg border-border focus-visible:ring-primary bg-background"
                autoFocus
              />
            </div>
          )}

          {/* Seletor de Avatares no estilo OpenBot / GrokBot (Exclusivo para Convidados) */}
          {!isGoogleUser && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-primary" />
                  <span>Avatar (17 Opções)</span>
                </label>
                {selectedAvatar && (
                  <button
                    type="button"
                    onClick={() => setSelectedAvatar(null)}
                    className="text-[11px] text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                  >
                    Usar inicial com cor
                  </button>
                )}
              </div>

              {/* Grid dos 17 Avatares com cores fixas e inicial clássica */}
              <div className="p-3 rounded-xl border border-border/60 bg-muted/20">
                <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                  {/* Opção Clássica: Apenas Inicial com cor sólida */}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => setSelectedAvatar(null)}
                        className={`size-11 sm:size-12 rounded-full flex items-center justify-center font-bold text-sm cursor-pointer border transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-95 ${
                          selectedAvatar === null
                            ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-105 shadow-xs'
                            : 'border-border/70 hover:scale-105 opacity-80 hover:opacity-100'
                        }`}
                        style={{
                          backgroundColor: color,
                          color: getContrastTextColor(color),
                        }}
                        aria-label="Usar inicial do nome com cor sólida"
                      >
                        {selectedAvatar === null ? <Check className="size-4 stroke-[3]" /> : initial}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top">Inicial clássica ({initial})</TooltipContent>
                  </Tooltip>

                  {/* 17 Avatares com cores fixas de assinatura */}
                  {PRESET_AVATARS.map((preset) => {
                    const isSelected = selectedBotId === preset.id || selectedAvatar === preset.url;
                    return (
                      <Tooltip key={preset.id}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => handleSelectBot(preset)}
                            className={`relative size-11 sm:size-12 rounded-full p-0.5 cursor-pointer border transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-95 ${
                              isSelected
                                ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-105 shadow-xs border-transparent'
                                : 'border-border/70 hover:scale-105 hover:border-border'
                            }`}
                            aria-label={`Selecionar avatar ${preset.name}`}
                          >
                            <img
                              src={preset.url}
                              alt={preset.name}
                              className="size-full rounded-full object-cover select-none"
                            />
                            {isSelected && (
                              <span className="absolute -top-0.5 -right-0.5 size-4 bg-primary text-primary-foreground rounded-full flex items-center justify-center shadow-xs">
                                <Check className="size-2.5 stroke-[3]" />
                              </span>
                            )}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="top">{preset.name}</TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Seletor de Cores do Cursor (Paleta expandida + Cores personalizadas) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground block">
                Cor do Cursor & Presença
              </label>
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-border/70 bg-muted/40 font-mono text-[10px] font-semibold text-foreground">
                <span
                  className="size-2.5 rounded-full border border-black/15 shadow-2xs"
                  style={{ backgroundColor: color }}
                />
                <span>{color.toUpperCase()}</span>
              </div>
            </div>

            {/* Grid de Cores Rápidas */}
            <div className="p-2.5 rounded-xl border border-border/60 bg-muted/20 space-y-2.5">
              <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5">
                {USER_COLOR_PRESETS.map((c) => {
                  const isSelected = c.value.toLowerCase() === color.toLowerCase();
                  const checkColor = getContrastTextColor(c.value);
                  return (
                    <Tooltip key={c.value}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => handleColorChange(c.value)}
                          className={`size-7 sm:size-7.5 rounded-lg transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] flex items-center justify-center cursor-pointer border active:scale-[0.93] ${
                            isSelected
                              ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-110 shadow-xs'
                              : 'border-black/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.value }}
                          aria-label={`Selecionar cor ${c.name} (${c.value})`}
                        >
                          {isSelected && (
                            <Check
                              className="size-3.5 stroke-[3]"
                              style={{ color: checkColor }}
                            />
                          )}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top">
                        {c.name} ({c.value})
                      </TooltipContent>
                    </Tooltip>
                  );
                })}

                {/* Botão Seletor de Cor Personalizada Livre (Pipette / Color Picker) */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <label
                      className={`relative size-7 sm:size-7.5 rounded-lg border flex items-center justify-center cursor-pointer transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.93] bg-gradient-to-tr from-rose-500 via-indigo-500 to-emerald-400 shadow-xs ${
                        !isPresetColor
                          ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-110'
                          : 'border-border hover:scale-105'
                      }`}
                      title="Escolher qualquer cor personalizada"
                    >
                      <Pipette className="size-3.5 text-white drop-shadow-xs" />
                      <input
                        type="color"
                        value={color.startsWith('#') && color.length === 7 ? color : '#3b82f6'}
                        onChange={(e) => handleColorChange(e.target.value)}
                        className="sr-only"
                      />
                    </label>
                  </TooltipTrigger>
                  <TooltipContent side="top">Escolher cor personalizada...</TooltipContent>
                </Tooltip>
              </div>

              {/* Linha de Cor Personalizada Ativa e Digitação Hex */}
              <div className="flex items-center justify-between pt-2 border-t border-border/50 text-[11px]">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Pipette className="size-3 text-muted-foreground shrink-0" />
                  <span>Personalizada:</span>
                  {!isPresetColor ? (
                    <span className="font-semibold text-primary">Ativa no cursor</span>
                  ) : (
                    <span className="text-[10px] text-muted-foreground/75">Clique no arco-íris</span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-mono text-muted-foreground">#</span>
                  <Input
                    type="text"
                    value={color.replace(/^#/, '')}
                    maxLength={6}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9a-fA-F]/g, '');
                      handleColorChange(`#${clean}`);
                    }}
                    className="h-6 w-18 px-1.5 text-[10px] font-mono font-semibold uppercase bg-background rounded-md text-center"
                    placeholder="HEX"
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-8 text-xs rounded-lg active:scale-[0.97]"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={!hasChanges || isSaving || (!isGoogleUser && !trimmedName)}
              className="h-8 text-xs font-medium rounded-lg gap-1.5 active:scale-[0.97]"
            >
              {isSaving ? (
                <span>Salvando...</span>
              ) : (
                <>
                  <Check className="size-3.5" />
                  <span>{isGoogleUser ? 'Salvar Cor do Cursor' : 'Salvar Alterações'}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </ResponsiveModalContent>
    </ResponsiveModalRoot>
  );
};

EditProfileModal.displayName = 'EditProfileModal';
