/* eslint-disable @next/next/no-img-element -- static SVG logos and remote cover art; images are unoptimized for static export anyway */
'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import MusicNoteIcon from '@mui/icons-material/MusicNote';
import { ImageRef, pickImage } from '@/lib/library';

const asset = (path: string) => `${process.env.BASE_PATH ?? ''}${path}`;

// Official logo files from https://developer.spotify.com/documentation/design.
// Guidelines: full logo >= 70px wide, icon >= 21px, keep clear space of half the icon height,
// and use the monochrome (white) version on non-black backgrounds.
export function SpotifyLogo({ variant = 'full', height = 24 }: { variant?: 'full' | 'icon'; height?: number }) {
  const src = variant === 'full' ? '/spotify/full-logo-white.svg' : '/spotify/icon-white.svg';
  return (
    <img
      src={asset(src)}
      alt="Spotify"
      height={height}
      style={{ height, width: 'auto', minWidth: variant === 'full' ? 70 : 21, display: 'block' }}
    />
  );
}

/** "Content from Spotify" attribution shown alongside any Spotify metadata. */
export function SpotifyAttribution() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5 }}>
      <Box component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>Content from</Box>
      <SpotifyLogo height={22} />
    </Box>
  );
}

type LinkLabel = 'Open Spotify' | 'Play on Spotify';

/** Link-back to the item on Spotify using the wording from Spotify's design guidelines. */
export function SpotifyLinkButton({ url, label = 'Open Spotify', compact = false }: {
  url: string;
  label?: LinkLabel;
  compact?: boolean;
}) {
  const icon = <img src={asset('/spotify/icon-white.svg')} alt="" width={21} height={21} />;
  if (compact) {
    return (
      <Tooltip title={label}>
        <IconButton
          component="a"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          size="small"
          onClick={e => e.stopPropagation()}
        >
          {icon}
        </IconButton>
      </Tooltip>
    );
  }
  return (
    <Button
      component="a"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      variant="outlined"
      size="small"
      startIcon={icon}
      onClick={e => e.stopPropagation()}
    >
      {label.toUpperCase()}
    </Button>
  );
}

/**
 * Cover art exactly as Spotify provides it: never cropped (object-fit: contain),
 * nothing drawn over it, and 4px/8px corner radius per the design guidelines.
 */
export function Artwork({ images, size, alt }: { images: ImageRef[]; size: number | string; alt: string }) {
  const numericSize = typeof size === 'number' ? size : 300;
  const url = pickImage(images, numericSize * 2); // 2x for high-DPI screens
  const radius = numericSize >= 160 ? '8px' : '4px';
  return (
    <Box
      sx={{
        width: size,
        aspectRatio: '1 / 1',
        flexShrink: 0,
        borderRadius: radius,
        overflow: 'hidden',
        bgcolor: '#282828',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {url ? (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          decoding="async"
          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
        />
      ) : (
        <MusicNoteIcon sx={{ color: 'text.disabled', fontSize: numericSize / 2.5 }} />
      )}
    </Box>
  );
}
