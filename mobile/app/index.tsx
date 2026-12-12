import { Redirect, type Href } from "expo-router"
import { ActivityIndicator, StyleSheet, View } from "react-native"
import { useAuth } from "@/lib/auth-context"
import { useWelcomeSeen } from "@/lib/welcome"
import { colors } from "@/lib/theme"

export default function Index() {
  const { user, loading, pinUnlocked } = useAuth()
  const welcomeSeen = useWelcomeSeen()
  if (loading || (!user && welcomeSeen === null)) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    )
  }
  if (!user) return <Redirect href={(welcomeSeen ? "/auth/login" : "/auth/welcome") as Href} />
  if (!pinUnlocked) return <Redirect href="/pin" />
  return <Redirect href="/(app)/hub" />
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
})
