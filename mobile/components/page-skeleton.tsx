import { StyleSheet, View } from "react-native"
import { Skeleton, SkeletonText } from "@/components/ui/skeleton"
import { radius, space } from "@/lib/theme"

/**
 * First load of a whole screen, in the shape of what is coming (Skeleton): `detail` is a heading block over rows,
 * `form` is labelled fields over a button, `media` is a picture over text.
 */
export function PageSkeleton({ variant = "detail" }: { variant?: "detail" | "form" | "media" }) {
  return (
    <View style={styles.wrap}>
      {variant === "form" ? (
        <>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={styles.field}>
              <Skeleton width="35%" height={12} />
              <Skeleton height={52} rounded={radius.row} />
            </View>
          ))}
          <Skeleton height={52} rounded={radius.card} />
        </>
      ) : (
        <>
          <Skeleton height={variant === "media" ? 200 : 112} rounded={radius.card} />
          <SkeletonText lines={3} />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={64} rounded={radius.row} />
          ))}
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { width: "100%", gap: space.lg, paddingVertical: space.lg },
  field: { gap: space.sm },
})
