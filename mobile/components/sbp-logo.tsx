import { StyleSheet, View } from "react-native"
import Svg, { Path } from "react-native-svg"

const MARK = (
  <>
    <Path fill="#fff" d="M0 0h28v28H0z" />
      <Path fill="#5B57A2" d="m6.609 8.852 2.208 3.947v2.407l-2.206 3.94z" />
      <Path fill="#D90751" d="m15.087 11.363 2.07-1.268 4.234-.005-6.304 3.862z" />
      <Path fill="#FAB718" d="m15.075 8.829.012 5.225-2.213-1.36v-7.81z" />
      <Path fill="#ED6F26" d="m21.39 10.09-4.234.005-2.08-1.266-2.202-3.946z" />
      <Path fill="#63B22F" d="M15.087 19.167v-2.535l-2.213-1.334v7.819z" />
      <Path fill="#1487C9" d="M17.151 17.91 8.817 12.8 6.609 8.852l14.773 9.054z" />
      <Path fill="#017F36" d="m12.875 23.117 2.212-3.95 2.064-1.256 4.23-.006z" />
    <Path fill="#984995" d="m6.611 19.145 6.281-3.847-2.111-1.296-1.964 1.204z" />
  </>
)

/** Official-style SBP (Система быстрых платежей) mark for pay-with rows. */
export function SbpLogo({ size = 28, fill }: { size?: number; /** Edge-to-edge inside a 40×40 pay rail icon well. */ fill?: boolean }) {
  if (fill) {
    return (
      <View style={styles.fill} accessibilityLabel="SBP">
        <Svg width="100%" height="100%" viewBox="0 0 28 28" fill="none">
          {MARK}
        </Svg>
      </View>
    )
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none" accessibilityLabel="SBP">
      {MARK}
    </Svg>
  )
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill as object },
})