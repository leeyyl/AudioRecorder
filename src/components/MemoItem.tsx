import { useCallback, useEffect } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { FontAwesome5 } from '@expo/vector-icons'
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio'
import { Extrapolation, interpolate } from 'react-native-reanimated'

export type Memo = {
  uri: string // audio file uri
  metering: number[] // dB array
}

/**
 * Component to display an audio record item
 */
const MemoItem = ({ memo }: { memo: Memo }) => {
  const player = useAudioPlayer(
    { uri: memo.uri },
    { updateInterval: Math.round(1000 / 60) }
  )
  const status = useAudioPlayerStatus(player)

  useEffect(() => {
    if (status.didJustFinish) {
      void player.seekTo(0)
    }
  }, [status.didJustFinish, player])

  /**
   * Play or pause the audio
   */
  const playSound = useCallback(async () => {
    if (status.playing) {
      player.pause()
      return
    }
    if (status.duration > 0 && status.currentTime >= status.duration) {
      await player.seekTo(0)
    }
    player.play()
  }, [player, status.playing, status.duration, status.currentTime])

  /**
   * Format seconds to minutes:seconds
   */
  const formatSeconds = (seconds: number) => {
    const totalSeconds = Math.max(0, Math.floor(seconds || 0))
    const minutes = Math.floor(totalSeconds / 60)
    const remainingSeconds = totalSeconds % 60
    return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`
  }

  const isPlaying = status.playing
  const position = status.currentTime ?? 0
  const duration = status.duration ?? 0
  const progress =
    duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0

  // Compress or expand the audio waveform to fit the playback duration
  const numLines = 50
  const lines: number[] = []

  for (let i = 0; i < numLines; i++) {
    if (memo.metering.length === 0) {
      lines.push(NaN)
      continue
    }
    const meteringIndex = Math.floor((i * memo.metering.length) / numLines)
    const nextMeteringIndex = Math.max(
      meteringIndex + 1,
      Math.ceil(((i + 1) * memo.metering.length) / numLines)
    )
    const values = memo.metering.slice(meteringIndex, nextMeteringIndex)
    const average =
      values.length > 0
        ? values.reduce((sum, a) => sum + a, 0) / values.length
        : NaN
    lines.push(average)
  }

  // Fix the wave line height NaN issue
  const waveLineHeight = (db: number) => {
    const height = interpolate(
      db,
      [-60, 0],
      [5, 50],
      Extrapolation.CLAMP
    )
    return isNaN(height) ? 5 : height
  }

  const isValidLine = (db: unknown): db is number =>
    typeof db === 'number' && !isNaN(db)

  return (
    <View style={styles.container}>
      <FontAwesome5
        onPress={playSound}
        name={isPlaying ? 'pause' : 'play'}
        size={20}
        color={'gray'}
      />

      <View style={styles.playbackContainer}>
        <View style={styles.wave}>
          {lines.map((db, index) => (
            <View
              key={index}
              style={[
                styles.waveLine,
                {
                  height: isValidLine(db) ? waveLineHeight(db) : 5,
                  backgroundColor:
                    progress > index / lines.length ? 'royalblue' : 'gainsboro',
                },
              ]}
            />
          ))}
        </View>

        <Text
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            color: 'gray',
            fontFamily: 'Inter',
            fontSize: 12,
          }}
        >
          {formatSeconds(position)} / {formatSeconds(duration)}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'white',
    margin: 5,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 15,

    // shadow
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.22,
    shadowRadius: 2.22,

    elevation: 3,
  },
  playbackContainer: {
    flex: 1,
    height: 80,
    justifyContent: 'center',
  },
  wave: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  waveLine: {
    flex: 1,
    height: 30,
    backgroundColor: 'gainsboro',
    borderRadius: 20,
  },
})

export default MemoItem
