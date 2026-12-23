import { KRAComponent, KRAView, VIEW_TYPE_KRA } from "./extensions/kra"
import { ExtensionView } from "./extensionView"
import { ExtensionComponent } from "./extensionComponent"
import { OBJComponent, OBJView, VIEW_TYPE_OBJ } from "./extensions/obj"
import { GLBComponent, GLBView, VIEW_TYPE_GLB } from "./extensions/glb"
import { PSDComponent, PSDView, VIEW_TYPE_PSD } from "./extensions/psd"
import { CLIPComponent, CLIPView, VIEW_TYPE_CLIP } from "./extensions/clip"
import { STLComponent, STLView, VIEW_TYPE_STL } from "./extensions/stl"
import { AIComponent, AIView, VIEW_TYPE_AI } from "./extensions/ai"
import { TGAComponent, TGAView, VIEW_TYPE_TGA } from "./extensions/tga"
import { TIFFComponent, TIFFView, VIEW_TYPE_TIFF } from "./extensions/tiff"
import { EXRComponent, EXRView, VIEW_TYPE_EXR } from "./extensions/exr"
import { DDSComponent, DDSView, VIEW_TYPE_DDS } from "./extensions/dds"
import { HDRComponent, HDRView, VIEW_TYPE_HDR } from "./extensions/hdr"
import { FBXComponent, FBXView, VIEW_TYPE_FBX } from "./extensions/fbx"
import { PURComponent, PURView, VIEW_TYPE_PUR } from "./extensions/pur"
import { JFIFComponent, JFIFView, VIEW_TYPE_JFIF } from "./extensions/jfif"
import { JXLComponent, JXLView, VIEW_TYPE_JXL } from "./extensions/jxl"

export type Extension = {
	types: string[],
	view_type: string,
	view: new (...args: ConstructorParameters<typeof ExtensionView>) => ExtensionView<ExtensionComponent>,
	component: new (...args: ConstructorParameters<typeof ExtensionComponent>) => ExtensionComponent,
}

// Type should match settings field
export const EXTENSION_REGISTRY: Extension[] = [
	{ types: ["kra"], view_type: VIEW_TYPE_KRA, view: KRAView, component: KRAComponent },
	{ types: ["clip"], view_type: VIEW_TYPE_CLIP, view: CLIPView, component: CLIPComponent },
	{ types: ["obj"], view_type: VIEW_TYPE_OBJ, view: OBJView, component: OBJComponent },
	{ types: ["glb", "gltf"], view_type: VIEW_TYPE_GLB, view: GLBView, component: GLBComponent },
	{ types: ["psd"], view_type: VIEW_TYPE_PSD, view: PSDView, component: PSDComponent },
	{ types: ["stl"], view_type: VIEW_TYPE_STL, view: STLView, component: STLComponent },
	{ types: ["ai"], view_type: VIEW_TYPE_AI, view: AIView, component: AIComponent },
	{ types: ["tga"], view_type: VIEW_TYPE_TGA, view: TGAView, component: TGAComponent },
	{ types: ["tif", "tiff"], view_type: VIEW_TYPE_TIFF, view: TIFFView, component: TIFFComponent },
	{ types: ["exr"], view_type: VIEW_TYPE_EXR, view: EXRView, component: EXRComponent },
	{ types: ["dds"], view_type: VIEW_TYPE_DDS, view: DDSView, component: DDSComponent },
	{ types: ["hdr"], view_type: VIEW_TYPE_HDR, view: HDRView, component: HDRComponent },
	{ types: ["fbx"], view_type: VIEW_TYPE_FBX, view: FBXView, component: FBXComponent },
	{ types: ["pur"], view_type: VIEW_TYPE_PUR, view: PURView, component: PURComponent },
	{ types: ["jfif"], view_type: VIEW_TYPE_JFIF, view: JFIFView, component: JFIFComponent },
	{ types: ["jxl"], view_type: VIEW_TYPE_JXL, view: JXLView, component: JXLComponent },
]
