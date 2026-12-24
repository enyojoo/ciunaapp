import Svg, { Circle, Path, Rect } from "react-native-svg"
import { designColors } from "@ciuna/shared/design"

export type IllustrationName = "orders" | "favourites" | "search" | "offline"

const { brandPrimary: brand, ink, surface: plate, lineFood, lineMart, lineSend, lineExperts, lineHome } = designColors

/** The empty-state artwork of the design card BrandAssets: circles, rounded rectangles and the line tints, 200×150. */
export function Illustration({ name, width = 180 }: { name: IllustrationName; width?: number }) {
  return (
    <Svg width={width} height={width * 0.75} viewBox="0 0 200 150">
      {name === "orders" ? (
        <>
          <Rect x={52} y={22} width={96} height={108} rx={14} fill={plate} stroke={ink} strokeWidth={3} />
          <Rect x={66} y={44} width={68} height={8} rx={4} fill={lineFood} />
          <Rect x={66} y={62} width={52} height={8} rx={4} fill={lineMart} />
          <Rect x={66} y={80} width={60} height={8} rx={4} fill={lineSend} />
          <Circle cx={138} cy={112} r={18} fill={brand} />
          <Circle cx={32} cy={40} r={10} fill={lineExperts} />
        </>
      ) : name === "favourites" ? (
        <>
          <Circle cx={100} cy={70} r={48} fill={lineHome} />
          <Path d="M100 100s-30-19-30-43a17 17 0 0 1 30-10 17 17 0 0 1 30 10c0 24-30 43-30 43z" fill={plate} stroke={ink} strokeWidth={3} strokeLinejoin="round" />
          <Circle cx={156} cy={34} r={9} fill={brand} />
          <Circle cx={40} cy={112} r={12} fill={lineSend} />
        </>
      ) : name === "search" ? (
        <>
          <Circle cx={92} cy={70} r={40} fill={lineSend} />
          <Circle cx={92} cy={70} r={24} fill={plate} />
          <Path d="M110 88l28 28" stroke={ink} strokeWidth={10} strokeLinecap="round" />
          <Circle cx={150} cy={32} r={10} fill={brand} />
          <Circle cx={36} cy={112} r={8} fill={lineMart} />
        </>
      ) : (
        <>
          <Path d="M40 72a80 80 0 0 1 120 0" stroke={lineExperts} strokeWidth={12} fill="none" strokeLinecap="round" />
          <Path d="M64 94a48 48 0 0 1 72 0" stroke={lineSend} strokeWidth={12} fill="none" strokeLinecap="round" />
          <Circle cx={100} cy={116} r={10} fill={brand} />
          <Path d="M58 28l84 100" stroke={ink} strokeWidth={6} strokeLinecap="round" />
        </>
      )}
    </Svg>
  )
}
