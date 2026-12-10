'use client';

import { useMemo, useState } from 'react';
import Fuse from 'fuse.js';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Typography from '@mui/material/Typography';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import SearchIcon from '@mui/icons-material/Search';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import { PlaylistSummary } from '@/lib/library';
import { Artwork, SpotifyLinkButton } from './spotify';

const PAGE_SIZE = 48;

function PlaylistCard({ playlist, selected, disabled, onClick }: {
  playlist: PlaylistSummary;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Card
      variant="outlined"
      sx={{
        borderWidth: 2,
        borderColor: selected ? 'primary.main' : 'transparent',
        bgcolor: selected ? 'rgba(255,255,255,0.08)' : 'background.paper',
        transition: 'background-color 150ms, border-color 150ms',
        '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' },
      }}
    >
      <CardActionArea onClick={onClick} disabled={disabled} sx={{ p: 1.5, pb: 0.5, alignItems: 'stretch' }}>
        <Artwork images={playlist.images} size="100%" alt={`${playlist.name} cover art`} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1.25 }}>
          <Typography variant="subtitle2" noWrap title={playlist.name} sx={{ fontWeight: 700, flexGrow: 1 }}>
            {playlist.name}
          </Typography>
          {/* Never dim or overlay the artwork itself; state is shown here instead. */}
          {disabled
            ? <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>Target</Typography>
            : selected
              ? <CheckCircleIcon fontSize="small" sx={{ color: 'secondary.main' }} />
              : <RadioButtonUncheckedIcon fontSize="small" sx={{ color: 'text.disabled' }} />}
        </Box>
      </CardActionArea>
      {/* Selection state and the link-back sit below the artwork, never on top of it. */}
      <Box sx={{ display: 'flex', alignItems: 'center', pl: 1.5, pr: 0.5, pb: 0.5 }}>
        <Typography
          variant="caption"
          color="text.secondary"
          noWrap
          title={`${playlist.total} tracks · ${playlist.ownerName}`}
          sx={{ flexGrow: 1 }}
        >
          {playlist.total} tracks · {playlist.ownerName}
        </Typography>
        <SpotifyLinkButton url={playlist.url} compact />
      </Box>
    </Card>
  );
}

export default function PlaylistPicker({ playlists, isSelected, isDisabled, onToggle, currentUserId, toolbar }: {
  playlists: PlaylistSummary[];
  isSelected: (p: PlaylistSummary) => boolean;
  isDisabled?: (p: PlaylistSummary) => boolean;
  onToggle: (p: PlaylistSummary) => void;
  currentUserId?: string;
  toolbar?: (visible: PlaylistSummary[]) => React.ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [page, setPage] = useState(1);

  const fuse = useMemo(() => new Fuse(playlists, { keys: ['name', 'ownerName'], threshold: 0.35 }), [playlists]);

  const visible = useMemo(() => {
    const base = query.trim()
      ? fuse.search(query.trim()).map(r => r.item)
      : [...playlists].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    return onlyMine && currentUserId ? base.filter(p => p.ownerId === currentUserId) : base;
  }, [fuse, playlists, query, onlyMine, currentUserId]);

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageItems = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
        <TextField
          placeholder="Search playlists"
          size="small"
          value={query}
          onChange={e => { setQuery(e.target.value); setPage(1); }}
          sx={{ flexGrow: 1, maxWidth: { sm: 420 } }}
          slotProps={{
            input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> },
          }}
        />
        <FormControlLabel
          control={<Switch checked={onlyMine} onChange={e => { setOnlyMine(e.target.checked); setPage(1); }} />}
          label="Only playlists I own"
        />
        <Box sx={{ flexGrow: 1 }} />
        {toolbar?.(visible)}
      </Stack>

      <Typography variant="body2" color="text.secondary">
        {visible.length} playlist{visible.length === 1 ? '' : 's'}
      </Typography>

      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
        }}
      >
        {pageItems.map(p => (
          <PlaylistCard
            key={p.id}
            playlist={p}
            selected={isSelected(p)}
            disabled={isDisabled?.(p)}
            onClick={() => onToggle(p)}
          />
        ))}
      </Box>

      {pageCount > 1 && (
        <Pagination
          count={pageCount}
          page={currentPage}
          onChange={(_, value) => { setPage(value); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          sx={{ alignSelf: 'center' }}
        />
      )}
    </Stack>
  );
}
