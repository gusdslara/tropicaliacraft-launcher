package net.kdt.pojavlaunch.downloader;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertSame;

import net.kdt.pojavlaunch.utils.maven.MavenName;
import net.kdt.pojavlaunch.value.LibrarySubstitution;
import net.kdt.pojavlaunch.value.SubstitutionMap;

import org.junit.Test;

import java.io.File;
import java.util.ArrayList;
import java.util.Arrays;

public class GameDownloadTest {
    private static TaskMetadata task(String path) {
        return new TaskMetadata(new File(path), null, 7139, "e9833a", 0);
    }

    /** orb.ogg and successful_hit.ogg are the same object in the 1.21.1 index. */
    @Test
    public void sameDestinationIsDownloadedOnce() {
        TaskMetadata orb = task("objects/e9/e9833a"), other = task("objects/aa/aabb"), hit = task("objects/e9/e9833a");
        assertEquals(Arrays.asList(orb, other), Downloader.uniqueByPath(new ArrayList<>(Arrays.asList(orb, other, hit))));
    }

    @Test
    public void mojangRepackagedLibrariesUseTheAndroidBuild() {
        LibrarySubstitution android = new LibrarySubstitution();
        SubstitutionMap map = new SubstitutionMap();
        map.libraries = new SubstitutionMap.LibraryMap();
        map.libraries.put(MavenName.parse("org.lwjgl:lwjgl:3.4.3"), android);
        assertSame(android, map.findSubstitution(MavenName.parse("org.lwjgl:lwjgl:3.4.3-mojang")));
        assertSame(android, map.findSubstitution(MavenName.parse("org.lwjgl:lwjgl:3.4.3")));
        assertNull(map.findSubstitution(MavenName.parse("org.lwjgl:lwjgl:3.4.3-mojang-2.15.0")));
        assertEquals("net/java/dev/jna/jna/5.19.1/jna-5.19.1.aar",
                MavenName.parse("net.java.dev.jna:jna:5.19.1-mojang").withoutMojangSuffix().toPath(null, ".aar"));
    }
}
