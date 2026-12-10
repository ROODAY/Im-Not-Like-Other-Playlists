'use client';

import { Fragment, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import Pagination from '@mui/material/Pagination';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { MatchMode, PlaylistWithTracks, TrackResult, findDuplicates } from '@/lib/compare';
import { Link as MetaLink, PlaylistSummary } from '@/lib/library';
import { Artwork, SpotifyAttribution, SpotifyLinkButton } from './spotify';

const PAGE_SIZE = 50;

function SpotifyText({ link, variant = 'body2', bold = false }: {
  link: MetaLink;
  variant?: 'body1' | 'body2';
  bold?: boolean;
}) {
  const sx = { fontWeight: bold ? 700 : 400 };
  if (!link.url) return <Typography component="span" variant={variant} sx={sx}>{link.name}</Typography>;
  return (
    <Link href={link.url} target="_blank" rel="noopener noreferrer" color="inherit" underline="hover" variant={variant} sx={sx}>
      {link.name}
    </Link>
  );
}

function PlaylistChip({ playlist, count }: { playlist: PlaylistSummary; count: number }) {
  return (
    <Chip
      size="small"
      variant="outlined"
      component="a"
      href={playlist.url}
      target="_blank"
      rel="noopener noreferrer"
      clickable
      title={`${playlist.name} (open on Spotify)`}
      label={count > 1 ? `${playlist.name} ×${count}` : playlist.name}
      sx={{ maxWidth: 220 }}
    />
  );
}

function TrackRow({ result }: { result: TrackResult }) {
  const { track } = result;
  return (
    <Box
      sx={{
        display: 'flex',
        gap: 1.5,
        alignItems: { xs: 'flex-start', md: 'center' },
        flexDirection: { xs: 'column', md: 'row' },
        py: 1.25,
        px: 1.5,
        bgcolor: result.isDuplicate ? 'rgba(255, 152, 0, 0.08)' : undefined,
      }}
    >
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', minWidth: 0, flex: '1 1 45%' }}>
        <Artwork images={track.images} size={48} alt={track.album ? `${track.album.name} cover art` : ''} />
        <Box sx={{ minWidth: 0 }}>
          {/* Truncated for layout; the full text is always available on hover via title. */}
          <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={track.name}>
            <SpotifyText link={{ name: track.name, url: track.url }} variant="body1" bold />
          </Box>
          <Box
            sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.secondary' }}
            title={[track.artists.map(a => a.name).join(', '), track.album?.name].filter(Boolean).join(' · ')}
          >
            {track.artists.map((a, i) => (
              <Fragment key={i}>{i > 0 && ', '}<SpotifyText link={a} /></Fragment>
            ))}
            {track.album && <> · <SpotifyText link={track.album} /></>}
          </Box>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, flex: '1 1 55%', alignItems: 'center' }}>
        {result.countInTarget > 1 && (
          <Chip size="small" color="warning" label={`${result.countInTarget}× in this playlist`} />
        )}
        {result.matches.map(m => <PlaylistChip key={m.playlist.id} playlist={m.playlist} count={m.count} />)}
        {!result.isDuplicate && <Typography variant="caption" color="text.disabled">Unique</Typography>}
      </Box>

      {track.url && <SpotifyLinkButton url={track.url} label="Play on Spotify" compact />}
    </Box>
  );
}

export default function Results({ target, others, unavailable }: {
  target: PlaylistWithTracks;
  others: PlaylistWithTracks[];
  unavailable: PlaylistSummary[];
}) {
  const [mode, setMode] = useState<MatchMode>('recording');
  const [filter, setFilter] = useState<'dupes' | 'all'>('dupes');
  const [page, setPage] = useState(1);

  const results = useMemo(() => findDuplicates(target, others, mode), [target, others, mode]);
  const dupes = useMemo(
    () => results
      .filter(r => r.isDuplicate)
      .sort((a, b) => (b.matches.length + b.countInTarget) - (a.matches.length + a.countInTarget)),
    [results],
  );
  const shown = filter === 'dupes' ? dupes : results;

  const overlap = useMemo(() => {
    const counts = new Map<string, { playlist: PlaylistSummary; shared: number }>();
    for (const r of dupes) {
      for (const m of r.matches) {
        const entry = counts.get(m.playlist.id) ?? { playlist: m.playlist, shared: 0 };
        entry.shared++;
        counts.set(m.playlist.id, entry);
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.shared - a.shared);
  }, [dupes]);

  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageItems = shown.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <Stack spacing={2}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
          <Artwork images={target.playlist.images} size={96} alt={`${target.playlist.name} cover art`} />
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="overline" color="text.secondary">Target playlist</Typography>
            <Typography variant="h5" sx={{ fontWeight: 800 }} noWrap title={target.playlist.name}>
              <Link href={target.playlist.url} target="_blank" rel="noopener noreferrer" color="inherit" underline="hover">
                {target.playlist.name}
              </Link>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {dupes.length === 0
                ? `All ${results.length} songs are unique across ${others.length} playlists.`
                : `${dupes.length} of ${results.length} songs aren't unique (checked against ${others.length} playlists).`}
            </Typography>
          </Box>
          <Stack spacing={1} sx={{ alignItems: { sm: 'flex-end' } }}>
            <SpotifyLinkButton url={target.playlist.url} />
            <SpotifyAttribution />
          </Stack>
        </Stack>
      </Paper>

      {unavailable.length > 0 && (
        <Alert severity="info">
          Spotify didn&apos;t return the contents of {unavailable.length} playlist
          {unavailable.length === 1 ? '' : 's'} (usually Spotify-made playlists), so they were skipped:{' '}
          {unavailable.map(p => p.name).join(', ')}
        </Alert>
      )}

      {overlap.length > 0 && (
        <Box>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Most overlap</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            {overlap.slice(0, 12).map(o => <PlaylistChip key={o.playlist.id} playlist={o.playlist} count={o.shared} />)}
          </Box>
        </Box>
      )}

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={filter}
          onChange={(_, v) => { if (v) { setFilter(v); setPage(1); } }}
        >
          <ToggleButton value="dupes">Duplicates ({dupes.length})</ToggleButton>
          <ToggleButton value="all">All songs ({results.length})</ToggleButton>
        </ToggleButtonGroup>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={mode}
          onChange={(_, v) => { if (v) { setMode(v); setPage(1); } }}
        >
          <ToggleButton value="recording">Same song</ToggleButton>
          <ToggleButton value="track">Exact track</ToggleButton>
        </ToggleButtonGroup>
        <Typography variant="caption" color="text.secondary">
          {mode === 'recording'
            ? 'Also matches the same recording on a different album, single or compilation (by ISRC).'
            : 'Only matches the exact same Spotify track.'}
        </Typography>
      </Stack>

      <Paper variant="outlined">
        {pageItems.length === 0 ? (
          <Typography sx={{ p: 3 }} color="text.secondary">Nothing to show. This playlist is unique!</Typography>
        ) : pageItems.map((r, i) => (
          <Fragment key={r.key}>
            {i > 0 && <Divider />}
            <TrackRow result={r} />
          </Fragment>
        ))}
      </Paper>

      {pageCount > 1 && (
        <Pagination count={pageCount} page={currentPage} onChange={(_, v) => setPage(v)} sx={{ alignSelf: 'center' }} />
      )}
    </Stack>
  );
}
