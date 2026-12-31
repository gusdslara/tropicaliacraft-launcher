//! The Horizon touch button images, kept outside the engine's resources.
//!
//! The engine reads them from its prepared resources, but preparing those resources replaces the
//! whole folder. Images written only there were wiped on the first launch: the buttons worked and
//! nobody could see them. So the launcher keeps its own copy and installs it once they are ready.
use std::{io, path::Path};

const MASTER: &str = "tropicalia-touch-theme";
const THEME: &str = "assets/minecraft/textures/gui/horizon/touch";

/// Keeps the images rendered by the launcher, replacing the previous set.
pub fn save<'a>(root: &Path, images: impl IntoIterator<Item = (&'a str, &'a [u8])>) -> io::Result<()> {
    let staging = root.join(format!("{MASTER}.partial"));
    let _ = std::fs::remove_dir_all(&staging);
    std::fs::create_dir_all(&staging)?;
    for (name, png) in images {
        std::fs::write(staging.join(name), png)?;
    }
    let master = root.join(MASTER);
    let _ = std::fs::remove_dir_all(&master);
    std::fs::rename(staging, master)
}

/// Copies the kept images into prepared engine resources; returns how many. Resources that are not
/// there yet are left alone, so a half-made folder never passes for an installation.
pub fn install(root: &Path, resources: &Path) -> io::Result<usize> {
    let master = root.join(MASTER);
    if !master.is_dir() || !resources.is_dir() {
        return Ok(0);
    }
    let theme = resources.join(THEME);
    std::fs::create_dir_all(&theme)?;
    let mut count = 0;
    for entry in std::fs::read_dir(master)? {
        let entry = entry?;
        std::fs::copy(entry.path(), theme.join(entry.file_name()))?;
        count += 1;
    }
    Ok(count)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temporary(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("tropicalia-touch-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn first_launch_has_the_buttons_after_the_resources_are_replaced() {
        let root = temporary("first");
        let resources = root.join("files/26.3");
        // Order of a first launch: controls applied, then the engine data prepared and swapped in.
        save(&root, [("jump_normal.png", b"art".as_slice())]).unwrap();
        assert_eq!(install(&root, &resources).unwrap(), 0);
        assert!(!resources.exists(), "must not fake an installation");
        std::fs::create_dir_all(&resources).unwrap();
        assert_eq!(install(&root, &resources).unwrap(), 1);
        assert_eq!(std::fs::read(resources.join(THEME).join("jump_normal.png")).unwrap(), b"art");
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn a_new_layout_replaces_the_kept_images() {
        let root = temporary("replace");
        save(&root, [("jump_normal.png", b"old".as_slice()), ("use_normal.png", b"old".as_slice())]).unwrap();
        save(&root, [("jump_normal.png", b"new".as_slice())]).unwrap();
        let resources = root.join("res");
        std::fs::create_dir_all(&resources).unwrap();
        assert_eq!(install(&root, &resources).unwrap(), 1);
        assert_eq!(std::fs::read(resources.join(THEME).join("jump_normal.png")).unwrap(), b"new");
        std::fs::remove_dir_all(root).unwrap();
    }
}
