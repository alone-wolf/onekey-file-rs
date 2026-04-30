use std::{env, path::PathBuf};

fn main() {
    let web_dist_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("manifest dir"))
        .join("..")
        .join("..")
        .join("web")
        .join("dist");

    println!("cargo:rerun-if-changed={}", web_dist_dir.display());

    if env::var("PROFILE").as_deref() != Ok("release") {
        return;
    }

    let required_files = ["index.html", "app.js", "style.css"];
    let missing_files = required_files
        .into_iter()
        .filter(|file| !web_dist_dir.join(file).is_file())
        .collect::<Vec<_>>();

    if !missing_files.is_empty() {
        panic!(
            "missing web/dist assets for release build: {}. Please run `cd web-ui && npm run build` first.",
            missing_files.join(", ")
        );
    }
}
